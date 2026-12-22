import { readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "../../src/lib/database.types";

/** Entorno LOCAL de Supabase (puertos y claves de `supabase status`). Las claves nunca se imprimen ni se guardan. */
export interface LocalEnv {
  apiUrl: string;
  publishableKey: string;
  secretKey: string;
  mailpitUrl: string;
}

let cached: LocalEnv | null = null;

export function localEnv(): LocalEnv {
  if (cached) return cached;
  const r = spawnSync("npx", ["supabase", "status", "-o", "env"], { shell: true, encoding: "utf8" });
  const out: Record<string, string> = {};
  for (const line of r.stdout.split(/\r?\n/)) {
    const m = line.match(/^([A-Z_]+)="?(.*?)"?$/);
    if (m?.[1]) out[m[1]] = m[2] ?? "";
  }
  if (!out.API_URL) throw new Error("Supabase local no está corriendo (npm run stack:up)");
  cached = { apiUrl: out.API_URL, publishableKey: out.PUBLISHABLE_KEY ?? out.ANON_KEY ?? "", secretKey: out.SECRET_KEY ?? out.SERVICE_ROLE_KEY ?? "", mailpitUrl: out.MAILPIT_URL ?? "" };
  return cached;
}

export function adminClient(): SupabaseClient<Database> {
  const e = localEnv();
  return createClient<Database>(e.apiUrl, e.secretKey, { auth: { persistSession: false, autoRefreshToken: false } });
}

export function anonClient(): SupabaseClient<Database> {
  const e = localEnv();
  return createClient<Database>(e.apiUrl, e.publishableKey, { auth: { persistSession: false, autoRefreshToken: false } });
}

export const PASSWORD = "Prueba-Local-2026!"; // credencial sintética de pruebas locales, no es un secreto

export interface TestUser { id: string; email: string; password: string }

/** Crea una cuenta confirmada y con la aceptación vigente (como si ya hubiera completado el registro). */
export async function createUser(opts: { accepted?: boolean; confirmed?: boolean; name?: string; phone?: string; role?: "admin" | "payments" | "door"; eventSlug?: string } = {}): Promise<TestUser> {
  const admin = adminClient();
  const email = `t-${randomUUID().slice(0, 8)}@example.test`;
  const [{ data: priv }, { data: terms }] = await Promise.all([admin.rpc("current_legal_version", { p_kind: "privacy" }), admin.rpc("current_legal_version", { p_kind: "terms" })]);
  const accepted = opts.accepted ?? true;
  const { data, error } = await admin.auth.admin.createUser({
    email,
    password: PASSWORD,
    email_confirm: opts.confirmed ?? true,
    user_metadata: { full_name: opts.name ?? "Persona de Prueba", ...(opts.phone ? { phone: opts.phone } : {}), ...(accepted ? { accepted_privacy_version: priv, accepted_terms_version: terms } : {}) },
  });
  if (error || !data.user) throw new Error(`No se pudo crear el usuario de prueba: ${error?.message}`);
  if (opts.role) {
    let eventId: string | null = null;
    if (opts.eventSlug) {
      const { data: ev } = await admin.from("events").select("id").eq("slug", opts.eventSlug).single();
      eventId = ev?.id ?? null;
    }
    const { error: e2 } = await admin.from("staff_roles").insert({ user_id: data.user.id, role: opts.role, event_id: eventId });
    if (e2) throw new Error(`No se pudo asignar el rol: ${e2.message}`);
  }
  return { id: data.user.id, email, password: PASSWORD };
}

export async function deleteUser(id: string) {
  await purgeUser(id);
}

interface MailpitMessage { ID: string; Subject: string; To: { Address: string }[] }

/** Espera el correo capturado para `to` y devuelve el primer enlace del cuerpo que contenga `contains`. */
export async function waitForMailLink(to: string, contains = "/auth/v1/verify", timeoutMs = 15000): Promise<string> {
  const { mailpitUrl } = localEnv();
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const res = await fetch(`${mailpitUrl}/api/v1/search?query=${encodeURIComponent(`to:${to}`)}`);
    const list = (await res.json()) as { messages?: MailpitMessage[] };
    const msg = list.messages?.[0];
    if (msg) {
      const full = (await (await fetch(`${mailpitUrl}/api/v1/message/${msg.ID}`)).json()) as { HTML?: string; Text?: string };
      const body = `${full.HTML ?? ""}\n${full.Text ?? ""}`.replace(/&amp;/g, "&");
      const link = body.match(new RegExp(`https?://[^\\s"'<>]*${contains.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}[^\\s"'<>]*`))?.[0];
      if (link) return link;
    }
    await new Promise((r) => setTimeout(r, 400));
  }
  throw new Error(`No llegó un correo a ${to} con un enlace que contenga ${contains}`);
}

export async function mailCount(to: string): Promise<number> {
  const { mailpitUrl } = localEnv();
  const res = await fetch(`${mailpitUrl}/api/v1/search?query=${encodeURIComponent(`to:${to}`)}`);
  return ((await res.json()) as { messages?: unknown[] }).messages?.length ?? 0;
}

/** Borra todo lo que un usuario de prueba dejó (los pedidos son historial: no se borran con la cuenta) y luego la cuenta. */
export async function purgeUser(id: string) {
  const admin = adminClient();
  const { data: orders } = await admin.from("orders").select("id").eq("user_id", id);
  const ids = (orders ?? []).map((o) => o.id);
  if (ids.length) {
    for (const orderId of ids) {
      const { data: files } = await admin.storage.from("comprobantes").list(orderId);
      if (files?.length) await admin.storage.from("comprobantes").remove(files.map((f) => `${orderId}/${f.name}`));
    }
    await wipeOrders(ids);
  }
  const { data: u } = await admin.auth.admin.getUserById(id);
  if (u.user?.email) await admin.from("email_outbox").delete().eq("to_email", u.user.email);
  await admin.from("scans").delete().eq("operator_id", id);
  await admin.auth.admin.deleteUser(id);
}

/** Inicia sesión como el usuario con la API (sin navegador) y devuelve un cliente con su sesión. */
export async function clientAs(user: TestUser) {
  const db = anonClient();
  const { error } = await db.auth.signInWithPassword({ email: user.email, password: user.password });
  if (error) throw new Error(`No se pudo iniciar sesión de prueba: ${error.message}`);
  return db;
}

/** Datos de la primera tanda de un evento (para reservar en pruebas). */
export async function firstBatch(slug: string) {
  const { data } = await adminClient().from("events").select("id, ticket_types(ticket_batches(id, price_cents))").eq("slug", slug).single();
  const batch = data!.ticket_types[0]!.ticket_batches[0]!;
  return { eventId: data!.id, batchId: batch.id, priceCents: batch.price_cents };
}

/** Reserva como el usuario por la función real de la base. Devuelve id y código del pedido. */
export async function reserveAs(user: TestUser, slug = "noche-de-salsa-y-bachata", quantity = 1) {
  const db = await clientAs(user);
  const { eventId, batchId } = await firstBatch(slug);
  const { data: id, error } = await db.rpc("reserve_tickets", { p_event_id: eventId, p_items: [{ batch_id: batchId, quantity }], p_idempotency_key: randomUUID() });
  if (error || !id) throw new Error(`No se pudo reservar: ${error?.message}`);
  const { data: o } = await db.from("orders").select("code").eq("id", id).single();
  return { id, code: o!.code };
}

/** Evento de prueba aislado (con su tanda) para no tocar el stock de la semilla. */
export async function createTestEvent(opts: { quota: number; batches?: number; priceCents?: number }) {
  const admin = adminClient();
  const slug = `it-${randomUUID().slice(0, 8)}`;
  const { data: ev, error } = await admin.from("events").insert({ slug, title: `Evento de prueba ${slug}`, starts_at: new Date(Date.now() + 400 * 86400_000).toISOString(), venue_id: "00000000-0000-4000-8000-000000000001", status: "published" }).select("id").single();
  if (error) throw new Error(error.message);
  const { data: tt } = await admin.from("ticket_types").insert({ event_id: ev.id, name: "General" }).select("id").single();
  const batches: string[] = [];
  for (let i = 0; i < (opts.batches ?? 1); i++) {
    const { data: b } = await admin.from("ticket_batches").insert({ ticket_type_id: tt!.id, name: `T${i + 1}`, price_cents: opts.priceCents ?? 1_000_000, quota: opts.quota }).select("id").single();
    batches.push(b!.id);
  }
  return { slug, eventId: ev.id, batches };
}

export async function dropTestEvent(eventId: string) {
  const admin = adminClient();
  const { data: orders } = await admin.from("orders").select("id").eq("event_id", eventId);
  const ids = (orders ?? []).map((o) => o.id);
  if (ids.length) {
    await wipeOrders(ids);
  }
  await admin.from("scans").delete().eq("event_id", eventId);
  await admin.from("events").delete().eq("id", eventId);
}

/** Espera un correo para `to` cuyo asunto contenga `subject` y devuelve su texto (Mailpit local). */
export async function waitForMailBySubject(to: string, subject: string, timeoutMs = 20000): Promise<{ subject: string; text: string; html: string }> {
  const { mailpitUrl } = localEnv();
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const list = (await (await fetch(`${mailpitUrl}/api/v1/search?query=${encodeURIComponent(`to:${to}`)}`)).json()) as { messages?: { ID: string; Subject: string }[] };
    const hit = list.messages?.find((m) => m.Subject.includes(subject));
    if (hit) {
      const full = (await (await fetch(`${mailpitUrl}/api/v1/message/${hit.ID}`)).json()) as { Text?: string; HTML?: string; Subject: string };
      return { subject: full.Subject, text: full.Text ?? "", html: full.HTML ?? "" };
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error(`No llegó un correo a ${to} con asunto «${subject}»`);
}

/** Cuántos correos para `to` tienen un asunto que contiene `subject` (Mailpit local). No espera. */
export async function countMailsBySubject(to: string, subject: string): Promise<number> {
  const { mailpitUrl } = localEnv();
  const list = (await (await fetch(`${mailpitUrl}/api/v1/search?query=${encodeURIComponent(`to:${to}`)}`)).json()) as { messages?: { Subject: string }[] };
  return (list.messages ?? []).filter((m) => m.Subject.includes(subject)).length;
}

/**
 * Compra completa por las funciones reales de la base (sin navegador): reserva → comprobante → conciliación por pagos.
 * Devuelve el pedido y los códigos de sus tickets (la puerta no puede leer tickets: se leen con la clave de servicio).
 */
export async function confirmedOrder(buyer: TestUser, payer: TestUser, opts: { slug?: string; quantity?: number } = {}) {
  const slug = opts.slug ?? "noche-de-salsa-y-bachata";
  const quantity = opts.quantity ?? 2;
  const { id, code } = await reserveAs(buyer, slug, quantity);
  const db = await clientAs(buyer);
  const proof = await db.rpc("attach_payment_proof", { p_order_id: id, p_storage_path: `tests/${id}/${randomUUID()}.png`, p_mime_type: "image/png", p_size_bytes: 1000 });
  if (proof.error) throw new Error(proof.error.message);
  const { data: order } = await adminClient().from("orders").select("total_cents").eq("id", id).single();
  const pay = await clientAs(payer);
  const rec = await pay.rpc("reconcile_order", { p_order_id: id, p_decision: "confirmar", p_external_id: `MOV-${randomUUID().slice(0, 12)}`, p_amount_cents: order!.total_cents, p_settled_at: new Date().toISOString() });
  if (rec.error) throw new Error(rec.error.message);
  const { data: tickets } = await adminClient().from("tickets").select("id, code, seq").eq("order_id", id).order("seq");
  return { id, code, tickets: tickets ?? [] };
}

/** Borra pedidos y todo lo que cuelga de ellos (tickets, escaneos, movimientos, conciliaciones, auditoría). */
async function wipeOrders(ids: string[]) {
  const admin = adminClient();
  const { data: tickets } = await admin.from("tickets").select("id").in("order_id", ids);
  const tids = (tickets ?? []).map((t) => t.id);
  if (tids.length) await admin.from("scans").delete().in("ticket_id", tids);
  await admin.from("tickets").delete().in("order_id", ids);
  await admin.from("reconciliations").delete().in("order_id", ids);
  await admin.from("payment_movements").delete().in("order_id", ids);
  await admin.from("audit_log").delete().in("entity_id", ids);
  await admin.from("orders").delete().in("id", ids); // ítems y comprobantes caen en cascada
}

/** Token del programador local (está en .env.local, que no se versiona). */
export function jobsSecret(): string {
  const env = readFileSync(".env.local", "utf8");
  const m = /^JOBS_SECRET=(.+)$/m.exec(env);
  if (!m?.[1]) throw new Error("Falta JOBS_SECRET en .env.local (npm run stack:up)");
  return m[1].trim();
}
