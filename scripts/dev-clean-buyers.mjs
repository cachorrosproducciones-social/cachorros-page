#!/usr/bin/env node
// Deja la base LOCAL lista para recorrer la compra de punta a punta con datos reales: borra los pedidos y todas las cuentas
// que no sean de administración, y vacía los contadores de frecuencia. NO toca eventos, ajustes, sponsors, imágenes ni la cuenta admin.
//   npm run dev:clean-buyers            → solo muestra qué borraría (ensayo)
//   npm run dev:clean-buyers -- --yes   → borra
// Solo local (aborta si Supabase no es 127.0.0.1/localhost). Nunca imprime claves ni correos completos de compradores reales.
import { createClient } from "@supabase/supabase-js";
import { spawnSync } from "node:child_process";

const apply = process.argv.includes("--yes");
const fail = (m) => { console.error(`✗ ${m}`); process.exit(1); };

const r = spawnSync("npx", ["supabase", "status", "-o", "env"], { shell: true, encoding: "utf8" });
const env = Object.fromEntries(r.stdout.split(/\r?\n/).map((l) => l.match(/^([A-Z_]+)="?(.*?)"?$/)).filter(Boolean).map((m) => [m[1], m[2]]));
if (!env.API_URL) fail("Supabase local no está corriendo. Ejecutá: npm run stack:up");
if (!/127\.0\.0\.1|localhost/.test(env.API_URL)) fail("Este script solo corre contra Supabase local.");
const db = createClient(env.API_URL, env.SECRET_KEY ?? env.SERVICE_ROLE_KEY, { auth: { persistSession: false } });
const must = (what, { error, data, count }) => { if (error) fail(`${what}: ${error.message}`); return data ?? count; };

const { data: admins } = await db.from("staff_roles").select("user_id").eq("role", "admin");
const keep = new Set((admins ?? []).map((a) => a.user_id));
if (!keep.size) fail("No hay ninguna cuenta con rol admin: no borro nada para no dejar el panel sin acceso.");

const users = [];
for (let page = 1; ; page++) {
  const { data, error } = await db.auth.admin.listUsers({ page, perPage: 200 });
  if (error) fail(`listUsers: ${error.message}`);
  users.push(...data.users);
  if (data.users.length < 200) break;
}
const doomed = users.filter((u) => !keep.has(u.id));
const ids = doomed.map((u) => u.id);

const orders = ids.length ? must("pedidos", await db.from("orders").select("id, code").in("user_id", ids)) : [];
const orderIds = orders.map((o) => o.id);
// Lo que impide borrar un pedido o una cuenta (claves RESTRICT): si existiera, se avisa en vez de borrar a ciegas.
const blockers = {};
if (orderIds.length) {
  for (const [table, col] of [["tickets", "order_id"], ["reconciliations", "order_id"], ["payment_movements", "order_id"]]) {
    const { count, error } = await db.from(table).select("*", { count: "exact", head: true }).in(col, orderIds);
    if (error) fail(`${table}: ${error.message}`);
    if (count) blockers[table] = count;
  }
}
const { data: proofs } = orderIds.length ? await db.from("payment_proofs").select("storage_path").in("order_id", orderIds) : { data: [] };

console.log(`Cuentas a conservar (admin): ${keep.size} · cuentas a borrar: ${doomed.length} · pedidos a borrar: ${orders.length} · comprobantes a borrar: ${proofs?.length ?? 0}`);
if (Object.keys(blockers).length) fail(`Hay registros que dependen de esos pedidos y no se borran solos: ${JSON.stringify(blockers)}. Revisalos antes (no se borró nada).`);
if (!apply) { console.log("Ensayo: no se borró nada. Para borrar: npm run dev:clean-buyers -- --yes"); process.exit(0); }

if (proofs?.length) must("archivos de comprobantes", await db.storage.from("comprobantes").remove(proofs.map((p) => p.storage_path)));
if (orderIds.length) must("pedidos", await db.from("orders").delete().in("id", orderIds));
for (const u of doomed) { const { error } = await db.auth.admin.deleteUser(u.id); if (error) fail(`borrar cuenta ${u.id}: ${error.message}`); }
must("contadores de frecuencia", await db.from("rate_limits").delete().neq("key", ""));

const left = await db.auth.admin.listUsers({ perPage: 200 });
console.log(`✓ Hecho. Cuentas que quedan: ${left.data?.users.length ?? "?"} (todas con rol admin).`);
