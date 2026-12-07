#!/usr/bin/env node
// Crea (o actualiza) cuentas SINTÉTICAS en el Supabase LOCAL para recorrer la app a mano. Uso: npm run dev:users
//  - comprador  → «Mis entradas»        (DEV_BUYER_EMAIL / DEV_BUYER_PASSWORD)
//  - admin      → panel de producción   (DEV_ADMIN_EMAIL / DEV_ADMIN_PASSWORD)
// Las credenciales se guardan en .env.local (git-ignorado, solo tu máquina). Si faltan, se generan contraseñas aleatorias.
// Solo local: usa la clave de servicio de `supabase status`. Nunca imprime contraseñas ni claves. Idempotente.
import { createClient } from "@supabase/supabase-js";
import { spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { appendFileSync, existsSync, readFileSync } from "node:fs";
import path from "node:path";

const ENV_LOCAL = path.resolve(import.meta.dirname, "..", ".env.local");
const read = () => Object.fromEntries((existsSync(ENV_LOCAL) ? readFileSync(ENV_LOCAL, "utf8") : "").split(/\r?\n/).map((l) => l.match(/^(DEV_[A-Z_]+)=(.*)$/)).filter(Boolean).map((m) => [m[1], m[2]]));
const saved = read();
const strong = () => "Dev-" + randomBytes(12).toString("base64url") + "-9a"; // largo, con mayúsculas, minúsculas, números y símbolo

const wanted = [
  { key: "BUYER", email: "comprador@cachorros.test", name: "Comprador Demo" },
  { key: "ADMIN", email: "admin@cachorros.test", name: "Admin Demo", role: "admin" },
];
const additions = [];
for (const w of wanted) {
  w.email = saved[`DEV_${w.key}_EMAIL`] ?? w.email;
  w.password = saved[`DEV_${w.key}_PASSWORD`] ?? strong();
  if (!saved[`DEV_${w.key}_EMAIL`]) additions.push(`DEV_${w.key}_EMAIL=${w.email}`);
  if (!saved[`DEV_${w.key}_PASSWORD`]) additions.push(`DEV_${w.key}_PASSWORD=${w.password}`);
}
if (!existsSync(ENV_LOCAL)) { console.error("✗ Falta .env.local. Ejecutá: npm run stack:up"); process.exit(1); }
if (additions.length) appendFileSync(ENV_LOCAL, (readFileSync(ENV_LOCAL, "utf8").endsWith("\n") ? "" : "\n") + "# Cuentas locales de desarrollo (npm run dev:users). Solo tu máquina.\n" + additions.join("\n") + "\n");

const r = spawnSync("npx", ["supabase", "status", "-o", "env"], { shell: true, encoding: "utf8" });
const env = Object.fromEntries(r.stdout.split(/\r?\n/).map((l) => l.match(/^([A-Z_]+)="?(.*?)"?$/)).filter(Boolean).map((m) => [m[1], m[2]]));
if (!env.API_URL) { console.error("✗ Supabase local no está corriendo. Ejecutá: npm run stack:up"); process.exit(1); }
if (!/127\.0\.0\.1|localhost/.test(env.API_URL)) { console.error("✗ Este script solo corre contra Supabase local."); process.exit(1); }

const admin = createClient(env.API_URL, env.SECRET_KEY ?? env.SERVICE_ROLE_KEY, { auth: { persistSession: false } });
const version = async (k) => (await admin.rpc("current_legal_version", { p_kind: k })).data;
const [priv, terms] = await Promise.all([version("privacy"), version("terms")]);

const { data: list } = await admin.auth.admin.listUsers({ perPage: 200 });
for (const p of wanted) {
  let user = list.users.find((u) => u.email === p.email);
  if (!user) {
    const { data, error } = await admin.auth.admin.createUser({ email: p.email, password: p.password, email_confirm: true, user_metadata: { full_name: p.name, accepted_privacy_version: priv, accepted_terms_version: terms } });
    if (error) { console.error(`✗ ${p.email}: ${error.message}`); process.exit(1); }
    user = data.user;
  } else {
    // La cuenta ya existía (p. ej. con la contraseña vieja del script): se deja con la contraseña guardada en .env.local.
    const { error } = await admin.auth.admin.updateUserById(user.id, { password: p.password, email_confirm: true });
    if (error) { console.error(`✗ ${p.email}: ${error.message}`); process.exit(1); }
  }
  if (p.role) await admin.from("staff_roles").upsert({ user_id: user.id, role: p.role, event_id: null }, { onConflict: "user_id,role,event_id", ignoreDuplicates: true });
  console.log(`✓ ${p.email}${p.role ? `  (rol: ${p.role})` : "  (Mis entradas)"}`);
}
console.log("\nUsuario y contraseña: variables DEV_BUYER_* y DEV_ADMIN_* en .env.local (no se imprimen).\nIngresá en http://127.0.0.1:3000/ingresar · el correo de pruebas llega a http://127.0.0.1:59324");
