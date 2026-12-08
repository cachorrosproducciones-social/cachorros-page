"use server";

import { updateTag } from "next/cache";
import { z } from "zod";
import { saleEndFromDay, TICKETS_PAGE_SIZE, UNLIMITED_QUOTA } from "@/lib/batches";
import { CATALOG_TAG } from "@/lib/catalog";
import { cordobaLocalToIso, parseArsToCents } from "@/lib/format";
import { messageFor } from "@/lib/orders";
import { qrDataUrl } from "@/lib/tickets";
import { getStaffUser } from "@/lib/supabase/server";

/**
 * Gestión de eventos (REQ-08). Se escribe con la SESIÓN de quien administra: la RLS de la base decide si puede
 * (solo el rol admin). Esta capa valida formato y traduce errores; no tiene privilegios propios.
 */

type SoldTicketRow = { ticket_id: string; holder_name: string | null; holder_email: string; type_name: string; batch_name: string; price_cents: number | null; order_code: string; seq: number; code_tail: string; issued_at: string; entered_at: string | null; status: string };

export type Result<T = object> = ({ ok: true } & T) | { ok: false; error: string };

const batchFields = z.object({
  name: z.string().trim().min(1).max(80),
  price: z.string().max(30),
  quota: z.number().int().min(0).max(UNLIMITED_QUOTA - 1).nullable(), // null = sin límite de cupo (exige fecha de cierre)
  salesStart: z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/).or(z.literal("")),
  salesEnd: z.string().regex(/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/).or(z.literal("")), // un día (sin hora): vale todo ese día
});

/** Fila lista para guardar, o null si el precio o las fechas no son válidos. */
function batchRow(d: z.infer<typeof batchFields>) {
  const cents = d.price.trim() === "0" ? 0 : parseArsToCents(d.price);
  const start = d.salesStart ? cordobaLocalToIso(d.salesStart) : null;
  const end = d.salesEnd ? saleEndFromDay(d.salesEnd) : null;
  if (d.quota === null && !d.salesEnd) return null; // sin cupo ni fecha, la tanda no cerraría nunca
  if (cents === null || (d.salesStart && !start) || (d.salesEnd && !end) || (start && end && end <= start)) return null;
  return { name: d.name, price_cents: cents, quota: d.quota ?? UNLIMITED_QUOTA, sales_start: start, sales_end: end };
}

const venueInput = z.object({
  name: z.string().trim().min(2).max(120),
  city: z.string().trim().min(2).max(80),
  address: z.string().trim().max(300),
});
const eventInput = z.object({
  id: z.uuid().optional(),
  title: z.string().trim().min(2).max(140),
  summary: z.string().trim().max(600),
  startsAt: z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/),
  venue: venueInput,
  salesPaused: z.boolean().optional(),
  batches: z.array(batchFields).max(20).optional(), // solo al crear
});

function failure(error: { code?: string; message?: string } | null): { ok: false; error: string } {
  if (error?.code === "23505") return { ok: false, error: messageFor("slug_repetido") };
  if (error?.code === "42501") return { ok: false, error: messageFor("sin_permiso") };
  return { ok: false, error: messageFor(error?.message) };
}

const slugify = (t: string) => t.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 70).replace(/-+$/g, "");
const likeEscape = (t: string) => t.replace(/[\\%_]/g, "\\$&");

type Db = Awaited<ReturnType<typeof getStaffUser>>["supabase"];

/** El salón sale de la dirección: si ya existe uno con ese nombre y ciudad se reutiliza; si no, se crea. Así toda la app sigue leyendo salones. */
async function venueIdFor(supabase: Db, v: z.infer<typeof venueInput>): Promise<string | null> {
  const { data: found } = await supabase.from("venues").select("id").ilike("name", likeEscape(v.name)).ilike("city", likeEscape(v.city)).limit(1).maybeSingle();
  if (found) {
    if (v.address) await supabase.from("venues").update({ address: v.address }).eq("id", found.id);
    return found.id;
  }
  const { data, error } = await supabase.from("venues").insert({ name: v.name, city: v.city, address: v.address || null }).select("id").single();
  return error ? null : data.id;
}

/** El enlace público se genera solo a partir del título; si ya existe se agrega -2, -3… */
async function freeSlug(supabase: Db, title: string): Promise<string> {
  const base = slugify(title) || "evento";
  const { data } = await supabase.from("events").select("slug").like("slug", `${likeEscape(base)}%`);
  const taken = new Set((data ?? []).map((r) => r.slug));
  if (!taken.has(base)) return base;
  for (let n = 2; n < 1000; n++) if (!taken.has(`${base}-${n}`)) return `${base}-${n}`;
  return `${base}-${Date.now()}`;
}

/** Crea (queda publicado: no hay borradores) o edita un evento. Al editar, el enlace público no cambia nunca. */
export async function saveEventAction(raw: unknown): Promise<Result<{ id: string; code: string }>> {
  const parsed = eventInput.safeParse(raw);
  const iso = parsed.success ? cordobaLocalToIso(parsed.data.startsAt) : null;
  if (!parsed.success || !iso) return { ok: false, error: messageFor("datos_invalidos") };
  const d = parsed.data;

  const { supabase, user } = await getStaffUser();
  if (!user) return { ok: false, error: messageFor("sin_permiso") };

  const newBatches = d.id ? [] : (d.batches ?? []).map(batchRow);
  if (newBatches.some((b) => !b)) return { ok: false, error: messageFor("datos_invalidos") };

  const venueId = await venueIdFor(supabase, d.venue);
  if (!venueId) return { ok: false, error: messageFor("sin_permiso") };
  const row = { title: d.title, summary: d.summary, starts_at: iso, venue_id: venueId };

  if (d.id) {
    const { data, error } = await supabase.from("events").update({ ...row, sales_paused: d.salesPaused ?? false }).eq("id", d.id).select("id, code").maybeSingle();
    if (error) return failure(error);
    if (!data) return { ok: false, error: messageFor("sin_permiso") }; // RLS: 0 filas = sin permiso
    await supabase.from("events").update({ status: "published" }).eq("id", d.id).eq("status", "draft"); // borradores viejos: salen al guardar
    updateTag(CATALOG_TAG);
    return { ok: true, id: data.id, code: data.code };
  }
  for (let attempt = 0; attempt < 3; attempt++) {
    const slug = await freeSlug(supabase, d.title);
    const { data, error } = await supabase.from("events").insert({ ...row, slug, status: "published" }).select("id, code").single();
    if (error?.code === "23505") continue; // otro evento tomó ese enlace justo ahora: se elige el siguiente libre
    if (error) return failure(error);
    const { data: type, error: typeError } = await supabase.from("ticket_types").insert({ event_id: data.id, name: "General", description: "Pista y barra" }).select("id").single();
    if (!typeError && newBatches.length) {
      const { error: batchError } = await supabase.from("ticket_batches").insert(newBatches.map((b) => ({ ...b!, ticket_type_id: type.id })));
      if (batchError) { await supabase.from("events").delete().eq("id", data.id); return failure(batchError); } // todo o nada: no queda un evento a medias
    }
    updateTag(CATALOG_TAG);
    return { ok: true, id: data.id, code: data.code };
  }
  return { ok: false, error: messageFor("slug_repetido") };
}

/** Borra un evento y, en cascada, sus tipos y tandas. Si ya tiene pedidos o entradas la base lo impide (restrict) y se explica. */
export async function deleteEventAction(id: string): Promise<Result> {
  if (!z.uuid().safeParse(id).success) return { ok: false, error: messageFor("datos_invalidos") };
  const { supabase, user } = await getStaffUser();
  if (!user) return { ok: false, error: messageFor("sin_permiso") };
  const { data, error } = await supabase.from("events").delete().eq("id", id).select("id").maybeSingle();
  if (error) return { ok: false, error: error.code === "23503" ? messageFor("evento_con_ventas") : messageFor(error.message) };
  if (!data) return { ok: false, error: messageFor("sin_permiso") };
  updateTag(CATALOG_TAG);
  return { ok: true };
}

const batchInput = batchFields.extend({ eventId: z.uuid(), id: z.uuid().optional() });

export async function saveBatchAction(raw: unknown): Promise<Result> {
  const parsed = batchInput.safeParse(raw);
  if (!parsed.success) return { ok: false, error: messageFor("datos_invalidos") };
  const d = parsed.data;
  const row = batchRow(d);
  if (!row) return { ok: false, error: messageFor("datos_invalidos") };

  const { supabase, user } = await getStaffUser();
  if (!user) return { ok: false, error: messageFor("sin_permiso") };

  if (d.id) {
    const { data, error } = await supabase.from("ticket_batches").update(row).eq("id", d.id).select("id").maybeSingle();
    if (error) return failure(error);
    if (!data) return { ok: false, error: messageFor("sin_permiso") };
    updateTag(CATALOG_TAG);
    return { ok: true };
  }
  const { data: type } = await supabase.from("ticket_types").select("id").eq("event_id", d.eventId).order("position").limit(1).maybeSingle();
  if (!type) return { ok: false, error: messageFor("datos_invalidos") };
  const { error } = await supabase.from("ticket_batches").insert({ ...row, ticket_type_id: type.id });
  if (error) return failure(error);
  updateTag(CATALOG_TAG);
  return { ok: true };
}

export async function deleteBatchAction(id: string): Promise<Result> {
  if (!z.uuid().safeParse(id).success) return { ok: false, error: messageFor("datos_invalidos") };
  const { supabase, user } = await getStaffUser();
  if (!user) return { ok: false, error: messageFor("sin_permiso") };
  const { data, error } = await supabase.from("ticket_batches").delete().eq("id", id).select("id").maybeSingle();
  if (error) return { ok: false, error: error.code === "23503" ? messageFor("tanda_con_pedidos") : messageFor(error.message) };
  if (!data) return { ok: false, error: messageFor("sin_permiso") };
  updateTag(CATALOG_TAG);
  return { ok: true };
}

/**
 * El QR de UNA entrada, para volver a compartirlo con el comprador o resolver un error en su cuenta. Solo lo puede pedir un administrador
 * (la RLS de `tickets` lo impone: quien no es admin solo ve las suyas) y solo si la entrada sigue activa. Contiene únicamente el código opaco.
 */
export async function ticketQrAction(ticketId: unknown): Promise<Result<{ qr: string; label: string }>> {
  const id = z.uuid().safeParse(ticketId);
  if (!id.success) return { ok: false, error: messageFor("datos_invalidos") };
  const { supabase, user } = await getStaffUser();
  if (!user) return { ok: false, error: messageFor("sin_permiso") };
  const { data: role } = await supabase.from("staff_roles").select("role").eq("user_id", user.id).eq("role", "admin").maybeSingle();
  if (!role) return { ok: false, error: messageFor("sin_permiso") };
  const { data, error } = await supabase.from("tickets").select("code, seq, status, events(title)").eq("id", id.data).maybeSingle();
  if (error || !data) return { ok: false, error: "No encontramos esa entrada." };
  if (data.status !== "activo") return { ok: false, error: "La entrada está anulada: ya no tiene un QR válido." };
  const ev = Array.isArray(data.events) ? data.events[0] : data.events;
  return { ok: true, qr: await qrDataUrl(data.code), label: `${ev?.title ?? "Evento"} · entrada ${data.seq}` };
}

const soldInput = z.object({
  eventId: z.uuid(),
  estado: z.enum(["", "activo", "anulado", "ingreso"]),
  q: z.string().trim().max(80),
  page: z.number().int().min(1).max(100000),
});

/** Una página (15 filas) de las entradas vendidas de un evento. La base vuelve a comprobar que quien pide es administrador. */
export async function soldTicketsAction(raw: unknown): Promise<Result<{ rows: SoldTicketRow[]; total: number }>> {
  const parsed = soldInput.safeParse(raw);
  if (!parsed.success) return { ok: false, error: messageFor("datos_invalidos") };
  const d = parsed.data;
  const { supabase, user } = await getStaffUser();
  if (!user) return { ok: false, error: messageFor("sin_permiso") };
  const { data, error } = await supabase.rpc("admin_sold_tickets", {
    p_event: d.eventId, p_status: d.estado || undefined, p_search: d.q || undefined,
    p_limit: TICKETS_PAGE_SIZE, p_offset: (d.page - 1) * TICKETS_PAGE_SIZE,
  });
  if (error) return { ok: false, error: error.code === "42501" ? messageFor("sin_permiso") : "No pudimos leer las entradas. Probá de nuevo." };
  const rows = data ?? [];
  return { ok: true, rows, total: Number(rows[0]?.total_count ?? 0) };
}
