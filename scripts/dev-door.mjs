#!/usr/bin/env node
// Crea (o actualiza) la cuenta ÚNICA de la puerta en el Supabase LOCAL, igual que se hace en producción. Uso: npm run dev:door
//  - Correo ficticio (DEV_DOOR_EMAIL, por defecto puerta@cachorros.test): no recibe correos ni entra al panel ni a «Mi cuenta».
//  - Contraseña: DEV_DOOR_PASSWORD en .env.local (si falta se genera una al azar). Nunca se imprime.
//  - Rol «Puerta» global: lista de entradas y escáner de cualquier evento activo, por /puerta.
// Solo local (clave de servicio de `supabase status`). Idempotente.
import { createClient } from "@supabase/supabase-js";
import { spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { appendFileSync, existsSync, readFileSync } from "node:fs";
import path from "node:path";

const ENV_LOCAL = path.resolve(import.meta.dirname, "..", ".env.local");
if (!existsSync(ENV_LOCAL)) { console.error("✗ Falta .env.local. Ejecutá: npm run stack:up"); process.exit(1); }
const text = readFileSync(ENV_LOCAL, "utf8");
const saved = Object.fromEntries(text.split(/\r?\n/).map((l) => l.match(/^(DEV_DOOR_[A-Z]+)=(.*)$/)).filter(Boolean).map((m) => [m[1], m[2]]));
const email = saved.DEV_DOOR_EMAIL ?? "puerta@cachorros.test";
const password = saved.DEV_DOOR_PASSWORD ?? "Dev-" + randomBytes(12).toString("base64url") + "-9a";
const additions = [];
if (!saved.DEV_DOOR_EMAIL) additions.push(`DEV_DOOR_EMAIL=${email}`);
if (!saved.DEV_DOOR_PASSWORD) additions.push(`DEV_DOOR_PASSWORD=${password}`);
if (additions.length) appendFileSync(ENV_LOCAL, (text.endsWith("\n") ? "" : "\n") + "# Cuenta local de la puerta (npm run dev:door). Solo tu máquina.\n" + additions.join("\n") + "\n");

const r = spawnSync("npx", ["supabase", "status", "-o", "env"], { shell: true, encoding: "utf8" });
const env = Object.fromEntries(r.stdout.split(/\r?\n/).map((l) => l.match(/^([A-Z_]+)="?(.*?)"?$/)).filter(Boolean).map((m) => [m[1], m[2]]));
if (!env.API_URL) { console.error("✗ Supabase local no está corriendo. Ejecutá: npm run stack:up"); process.exit(1); }
if (!/127\.0\.0\.1|localhost/.test(env.API_URL)) { console.error("✗ Este script solo corre contra Supabase local."); process.exit(1); }
const admin = createClient(env.API_URL, env.SECRET_KEY ?? env.SERVICE_ROLE_KEY, { auth: { persistSession: false } });

const { data: list } = await admin.auth.admin.listUsers({ perPage: 200 });
let user = list.users.find((u) => u.email === email);
if (!user) {
  // email_confirm: la cuenta nace confirmada y NO se manda ningún correo.
  const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { full_name: "Puerta" } });
  if (error) { console.error(`✗ ${email}: ${error.message}`); process.exit(1); }
  user = data.user;
} else {
  const { error } = await admin.auth.admin.updateUserById(user.id, { password, email_confirm: true });
  if (error) { console.error(`✗ ${email}: ${error.message}`); process.exit(1); }
}
const { error } = await admin.from("staff_roles").upsert({ user_id: user.id, role: "door", event_id: null }, { onConflict: "user_id,role,event_id", ignoreDuplicates: true });
if (error) { console.error(`✗ No se pudo dar el rol: ${error.message}`); process.exit(1); }
console.log(`✓ ${email}  (rol: puerta, todos los eventos activos)\n\nContraseña: variable DEV_DOOR_PASSWORD en .env.local (no se imprime).\nIngresá en http://127.0.0.1:${env.WEB_PORT ?? 3000}/puerta`);
