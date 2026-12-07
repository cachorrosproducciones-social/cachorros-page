#!/usr/bin/env node
// Crea pedidos de EJEMPLO en el Supabase LOCAL para ver cómo funciona «Pedidos» en el panel. Uso:
//   npm run dev:orders              crea los pedidos de muestra (si ya existen, avisa)
//   npm run dev:orders -- --reset   borra los de muestra y los vuelve a crear
//   npm run dev:orders -- --clean   solo borra los de muestra
// Todo es SINTÉTICO y se reconoce: compradores «muestra.*@cachorros.test», pedidos con clave «muestra-N» y comprobantes de juguete.
// Solo local (se niega a correr contra otra cosa). Usa la clave de servicio de .env.local y no imprime claves ni contraseñas.
import { createClient } from "@supabase/supabase-js";
import { randomBytes } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { deflateSync } from "node:zlib";

const ENV_FILE = path.resolve(import.meta.dirname, "..", ".env.local");
if (!existsSync(ENV_FILE)) { console.error("✗ Falta .env.local. Ejecutá: npm run stack:up"); process.exit(1); }
const env = Object.fromEntries(readFileSync(ENV_FILE, "utf8").split(/\r?\n/).map((l) => l.match(/^([A-Z_]+)=(.*)$/)).filter(Boolean).map((m) => [m[1], m[2]]));
const URL_ = env.NEXT_PUBLIC_SUPABASE_URL, PUB = env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, SECRET = env.SUPABASE_SECRET_KEY;
if (!URL_ || !PUB || !SECRET || !env.DEV_ADMIN_EMAIL || !env.DEV_ADMIN_PASSWORD) { console.error("✗ Faltan variables en .env.local (¿corriste npm run stack:up y npm run dev:users?)."); process.exit(1); }
if (!/127\.0\.0\.1|localhost/.test(URL_)) { console.error("✗ Este script solo corre contra Supabase local."); process.exit(1); }

const opts = (extra = {}) => ({ auth: { persistSession: false, autoRefreshToken: false }, ...extra });
const service = createClient(URL_, SECRET, opts());
const arg = (f) => process.argv.includes(f);
const EVENT_SLUG = "noche-de-salsa-y-bachata";
const PEOPLE = [
  ["lucia", "Lucía Fernández"], ["martin", "Martín Gómez"], ["camila", "Camila Rodríguez"], ["joaquin", "Joaquín Pérez"],
  ["valentina", "Valentina López"], ["santiago", "Santiago Díaz"], ["sofia", "Sofía Martínez"], ["matias", "Matías Romero"],
  ["florencia", "Florencia Álvarez"], ["nicolas", "Nicolás Torres"], ["agustina", "Agustina Ruiz"], ["facundo", "Facundo Sosa"],
];
// estado, cantidad de entradas, antigüedad en días, n.º de operación declarado
const SCENARIOS = [
  ["confirmado", 2, 6], ["confirmado", 1, 4], ["confirmado", 4, 3], ["confirmado", 2, 1], ["confirmado", 1, 0],
  ["revision", 2, 2, "5012345678"], ["revision", 1, 1, "5098765432"], ["revision", 3, 0, "5055512340"],
  ["observado", 1, 1, "5011122233"],
  ["reservado", 2, 0], ["reservado", 1, 0], ["reservado", 4, 0],
];

// Comprobante de juguete: un PNG válido (degradé) para que «Ver comprobante» abra algo.
const CRC = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc32 = (b) => { let c = 0xffffffff; for (const x of b) c = CRC[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
const chunk = (t, d) => { const l = Buffer.alloc(4); l.writeUInt32BE(d.length); const body = Buffer.concat([Buffer.from(t), d]); const c = Buffer.alloc(4); c.writeUInt32BE(crc32(body)); return Buffer.concat([l, body, c]); };
function proofPng(w = 360, h = 640) {
  const raw = Buffer.alloc((w * 3 + 1) * h);
  for (let y = 0; y < h; y++) { const r = y * (w * 3 + 1); for (let x = 0; x < w; x++) { raw[r + 1 + x * 3] = 240 - (y * 90) / h; raw[r + 2 + x * 3] = 245 - (y * 60) / h; raw[r + 3 + x * 3] = 250; } }
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 2;
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk("IHDR", ihdr), chunk("IDAT", deflateSync(raw)), chunk("IEND", Buffer.alloc(0))]);
}

async function clean() {
  const { data: orders } = await service.from("orders").select("id").like("idempotency_key", "muestra-%");
  const ids = (orders ?? []).map((o) => o.id);
  if (ids.length) {
    const { data: tix } = await service.from("tickets").select("id").in("order_id", ids);
    const tids = (tix ?? []).map((t) => t.id);
    const { data: proofs } = await service.from("payment_proofs").select("storage_path").in("order_id", ids);
    if (proofs?.length) await service.storage.from("comprobantes").remove(proofs.map((p) => p.storage_path));
    if (tids.length) await service.from("scans").delete().in("ticket_id", tids);
    await service.from("tickets").delete().in("order_id", ids);
    await service.from("reconciliations").delete().in("order_id", ids);
    await service.from("payment_movements").delete().in("order_id", ids);
    await service.from("audit_log").delete().in("entity_id", ids);
    await service.from("orders").delete().in("id", ids);
  }
  const { data: list } = await service.auth.admin.listUsers({ perPage: 500 });
  const mine = (list?.users ?? []).filter((u) => /^muestra\..+@cachorros\.test$/.test(u.email ?? ""));
  for (const u of mine) await service.auth.admin.deleteUser(u.id);
  await service.from("email_outbox").delete().like("to_email", "muestra.%@cachorros.test");
  return { orders: ids.length, users: mine.length };
}

if (arg("--clean") || arg("--reset")) {
  const r = await clean();
  console.log(`✓ Borrados ${r.orders} pedidos y ${r.users} compradores de muestra.`);
  if (arg("--clean")) process.exit(0);
}
const { count: existing } = await service.from("orders").select("id", { count: "exact", head: true }).like("idempotency_key", "muestra-%");
if (existing) { console.log(`Ya hay ${existing} pedidos de muestra. Para recrearlos: npm run dev:orders -- --reset`); process.exit(0); }

// Evento y tanda
const { data: ev } = await service.from("events").select("id, title").eq("slug", EVENT_SLUG).single();
const { data: batch } = await service.from("ticket_batches").select("id, price_cents, ticket_types!inner(event_id)").eq("ticket_types.event_id", ev.id).order("price_cents").limit(1).single();
if (!ev || !batch) { console.error("✗ No encontré el evento de ejemplo. ¿Corriste stack:reset-db (seed)?"); process.exit(1); }
const [priv, terms] = await Promise.all(["privacy", "terms"].map(async (k) => (await service.rpc("current_legal_version", { p_kind: k })).data));

// Compradores (contraseña aleatoria que no se guarda: solo se usa para reservar en su nombre)
const people = [];
for (const [key, name] of PEOPLE) {
  const email = `muestra.${key}@cachorros.test`, password = "Mu-" + randomBytes(12).toString("base64url") + "-7z";
  const { data, error } = await service.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { full_name: name, accepted_privacy_version: priv, accepted_terms_version: terms } });
  if (error) { console.error(`✗ ${email}: ${error.message}`); process.exit(1); }
  const c = createClient(URL_, PUB, opts());
  const { error: e2 } = await c.auth.signInWithPassword({ email, password });
  if (e2) { console.error(`✗ ${email}: ${e2.message}`); process.exit(1); }
  people.push({ id: data.user.id, name, c });
}
const admin = createClient(URL_, PUB, opts());
const { error: ae } = await admin.auth.signInWithPassword({ email: env.DEV_ADMIN_EMAIL, password: env.DEV_ADMIN_PASSWORD });
if (ae) { console.error("✗ No pude ingresar como admin local (¿corriste npm run dev:users?)."); process.exit(1); }

const proof = proofPng();
let confirmedN = 0, scanned = false;
const day = 864e5;
for (const [i, [state, qty, daysAgo, op]] of SCENARIOS.entries()) {
  const p = people[i];
  const r = await p.c.rpc("reserve_tickets", { p_event_id: ev.id, p_items: [{ batch_id: batch.id, quantity: qty }], p_idempotency_key: `muestra-${i + 1}` });
  if (r.error) { console.error(`✗ pedido ${i + 1}: ${r.error.message}`); process.exit(1); }
  const orderId = r.data;
  if (state !== "reservado") {
    const sp = `orders/${orderId}/muestra.png`;
    await service.storage.from("comprobantes").upload(sp, proof, { contentType: "image/png", upsert: true });
    const a = await p.c.rpc("attach_payment_proof", { p_order_id: orderId, p_storage_path: sp, p_mime_type: "image/png", p_size_bytes: proof.length, p_declared_at: new Date(Date.now() - daysAgo * day).toISOString(), ...(op ? { p_operation_id: op } : {}) });
    if (a.error) { console.error(`✗ comprobante ${i + 1}: ${a.error.message}`); process.exit(1); }
  }
  if (state === "confirmado") {
    confirmedN++;
    const { data: o } = await service.from("orders").select("total_cents").eq("id", orderId).single();
    const d = await admin.rpc("reconcile_order", { p_order_id: orderId, p_decision: "confirmar", p_external_id: `MOV-MUESTRA-${String(confirmedN).padStart(4, "0")}`, p_amount_cents: o.total_cents, p_settled_at: new Date(Date.now() - daysAgo * day).toISOString() });
    if (d.error) { console.error(`✗ conciliación ${i + 1}: ${d.error.message}`); process.exit(1); }
    if (!scanned && qty >= 2) { // una entrada ya ingresó, para ver «Ingresaron 1 de 2»
      const { data: t } = await service.from("tickets").select("code").eq("order_id", orderId).order("seq").limit(1).single();
      scanned = !(await admin.rpc("validate_ticket", { p_event_id: ev.id, p_code: t.code })).error;
    }
  }
  if (state === "observado") {
    const d = await admin.rpc("reconcile_order", { p_order_id: orderId, p_decision: "observar", p_reason: "El comprobante se ve cortado: subí otra captura completa." });
    if (d.error) { console.error(`✗ observación ${i + 1}: ${d.error.message}`); process.exit(1); }
  }
  // Fechas escalonadas para que los filtros por día y el orden tengan algo que mostrar (los reservados quedan de ahora: vencen a los 30 min)
  if (state !== "reservado" && daysAgo > 0) {
    const then = new Date(Date.now() - daysAgo * day).toISOString();
    await service.from("orders").update({ created_at: then }).eq("id", orderId);
    await service.from("payment_proofs").update({ created_at: then }).eq("order_id", orderId);
    await service.from("reconciliations").update({ decided_at: new Date(Date.now() - daysAgo * day + 36e5 * 2).toISOString() }).eq("order_id", orderId);
    await service.from("tickets").update({ issued_at: then }).eq("order_id", orderId);
  }
}
for (const p of people) await p.c.auth.signOut();
await admin.auth.signOut();

console.log(`✓ Pedidos de muestra creados para «${ev.title}»:\n  5 confirmados · 3 en revisión (con comprobante y n.º de operación) · 1 observado · 3 esperando pago`);
console.log("\nVerlos: ingresá por http://127.0.0.1:3000/admin/ingresar (DEV_ADMIN_* en .env.local) → Pedidos.");
console.log("Las reservas «esperando pago» vencen a los 30 minutos; para tenerlas de nuevo: npm run dev:orders -- --reset");
