#!/usr/bin/env node
// Orquesta el stack local: Supabase (CLI) + Next.js (Compose). Funciona en Windows, macOS y Linux.
// Uso: node scripts/stack.mjs <up|down|status|health|sync-env|mail <resend|mailpit>|reset-db [--yes]>
// Solo local: no toca ningún proyecto remoto. Nunca imprime claves.
import { spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { dockerEnv, envExtras, envValue, withoutOverridden } from "./env-keep.mjs";

const root = path.resolve(import.meta.dirname, "..");
const ENV_LOCAL = path.join(root, ".env.local"); // Next.js en el host (npm run dev)
const ENV_DOCKER = path.join(root, ".env.docker"); // Compose (Next en contenedor)
const DB_CONTAINER = "supabase_db_cachorros-local";
const WEB_PORT = process.env.WEB_PORT ?? "3000";
const sh = (cmd, args, opts = {}) => spawnSync(cmd, args, { cwd: root, shell: true, encoding: "utf8", ...opts });
const run = (cmd, args, opts = {}) => { const r = sh(cmd, args, { stdio: "inherit", ...opts }); if (r.status !== 0) fail(`falló: ${cmd} ${args.join(" ")}`); };
const fail = (m) => { console.error(`✗ ${m}`); process.exit(1); };
const ok = (m) => console.log(`✓ ${m}`);

function requireDocker() {
  const r = sh("docker", ["info", "--format", "{{.ServerVersion}}"]);
  if (r.status !== 0) fail("Docker no responde. Abrí Docker Desktop (contenedores Linux) y esperá a que diga «Engine running».");
  ok(`Docker ${r.stdout.trim()}`);
}

function supabaseEnv() {
  const r = sh("npx", ["supabase", "status", "-o", "env"]);
  if (r.status !== 0) return null;
  const out = {};
  for (const line of r.stdout.split(/\r?\n/)) {
    const m = line.match(/^([A-Z_]+)="?(.*?)"?$/);
    if (m) out[m[1]] = m[2];
  }
  return out.API_URL ? out : null;
}

function writeEnvFiles(s) {
  const key = s.PUBLISHABLE_KEY ?? s.ANON_KEY;
  const common = [
    `NEXT_PUBLIC_SITE_URL=http://127.0.0.1:${WEB_PORT}`,
    `NEXT_PUBLIC_SUPABASE_URL=${s.API_URL}`,
    `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=${key}`,
    `WEB_PORT=${WEB_PORT}`,
  ];
  // Solo servidor: clave de servicio local (subida de comprobantes y URLs firmadas) y valores de EJEMPLO que la persona pisa en
  // .env.local (datos de pago reales, correo por Resend): lo que ya esté cargado a mano manda y no se vuelve a generar.
  const serverOnly = [
    `SUPABASE_SECRET_KEY=${s.SECRET_KEY ?? s.SERVICE_ROLE_KEY ?? ""}`,
    "PAYMENT_HOLDER=Titular de ejemplo",
    "PAYMENT_ALIAS=cachorros.demo",
    "MAIL_ADAPTER=mailpit",
    `JOBS_SECRET=${randomBytes(24).toString("hex")}`,
  ];
  const head = "# Generado por scripts/stack.mjs. Valores LOCALES de desarrollo. No versionar.";
  // Lo que carga la persona (DEV_*, GOOGLE_*, MP_*, PAYMENT_*, MAIL_*, RESEND_*) vive en .env.local: regenerar el resto no debe borrarlo.
  const extras = envExtras(existsSync(ENV_LOCAL) ? readFileSync(ENV_LOCAL, "utf8") : "", () => randomBytes(32).toString("hex"));
  const local = [head, ...common, `SUPABASE_URL_INTERNAL=${s.API_URL}`, ...withoutOverridden(serverOnly, extras.local), `MAILPIT_URL=${s.MAILPIT_URL}`, ...extras.local].join("\n") + "\n";
  writeFileSync(ENV_LOCAL, local);
  // El contenedor se deriva de .env.local: ve exactamente lo mismo que el host (solo cambian las direcciones al host).
  writeFileSync(ENV_DOCKER, dockerEnv(local));
  ok(".env.local (host) y .env.docker (contenedor, derivado de .env.local) generados");
}

/** Solo reescribe .env.docker a partir de .env.local (que no se toca). */
function syncDockerEnv() {
  if (!existsSync(ENV_LOCAL)) fail("Falta .env.local. Ejecutá: npm run stack:up");
  writeFileSync(ENV_DOCKER, dockerEnv(readFileSync(ENV_LOCAL, "utf8")));
  ok(".env.docker regenerado desde .env.local (el contenedor ve lo mismo que el host)");
}

/**
 * Arranca Supabase local. Los correos de Auth (confirmación, recuperación) salen por Resend (`[auth.email.smtp]` de config.toml,
 * igual que producción); la clave se toma de .env.local y viaja solo en el entorno del proceso. Con `mailpit` se apaga ese SMTP
 * (para las pruebas automáticas, que leen el correo de Mailpit) con SUPABASE_AUTH_EMAIL_SMTP_ENABLED.
 */
function startSupabase(mode = "resend") {
  const local = existsSync(ENV_LOCAL) ? readFileSync(ENV_LOCAL, "utf8") : "";
  const key = envValue(local, "RESEND_API_KEY");
  if (mode === "resend" && !key) fail("Falta RESEND_API_KEY en .env.local: sin ella Auth no puede enviar correos reales. Para usar Mailpit: npm run stack:mail -- mailpit");
  const env = { ...process.env, ...(key ? { RESEND_API_KEY: key } : {}), ...(mode === "mailpit" ? { SUPABASE_AUTH_EMAIL_SMTP_ENABLED: "false" } : {}) };
  run("npx", ["supabase", "start"], { env });
}

async function get(url, headers = {}) {
  try { const r = await fetch(url, { headers, signal: AbortSignal.timeout(4000) }); return r.status; } catch { return 0; }
}

async function health({ wait = false } = {}) {
  const s = supabaseEnv();
  if (!s) fail("Supabase no está corriendo. Ejecutá: npm run stack:up");
  const key = s.PUBLISHABLE_KEY ?? s.ANON_KEY;
  const checks = [
    ["Supabase Auth  (navegador → " + s.API_URL + ")", () => get(`${s.API_URL}/auth/v1/health`, { apikey: key })],
    ["Supabase REST  (PostgREST)", () => get(`${s.API_URL}/rest/v1/`, { apikey: key })],
    ["Mailpit        (" + s.MAILPIT_URL + ")", () => get(s.MAILPIT_URL)],
    ["Studio         (" + s.STUDIO_URL + ")", () => get(s.STUDIO_URL)],
    ["Postgres       (pg_isready en contenedor)", async () => (sh("docker", ["exec", DB_CONTAINER, "pg_isready", "-U", "postgres"]).status === 0 ? 200 : 0)],
    ["Next.js        (http://127.0.0.1:" + WEB_PORT + ")", () => get(`http://127.0.0.1:${WEB_PORT}/`)],
  ];
  let bad = 0;
  for (const [name, fn] of checks) {
    let code = await fn();
    for (let i = 0; wait && code === 0 && i < 30; i++) { await new Promise((r) => setTimeout(r, 2000)); code = await fn(); }
    (code >= 200 && code < 500 ? ok : (m) => { bad++; console.error(`✗ ${m}`); })(`${name} → ${code || "sin respuesta"}`);
  }
  // Ruta desde el CONTENEDOR de Next hacia Supabase (host.docker.internal).
  let body = null;
  for (let i = 0; i < (wait ? 15 : 1) && !body; i++) {
    try { const r = await fetch(`http://127.0.0.1:${WEB_PORT}/api/health`, { signal: AbortSignal.timeout(5000) }); body = await r.json(); } catch { await new Promise((r) => setTimeout(r, 2000)); }
  }
  if (body?.supabase === "ok") ok("Contenedor Next → Supabase por host.docker.internal → ok");
  else { bad++; console.error(`✗ Contenedor Next → Supabase: ${JSON.stringify(body)}`); }
  if (bad) process.exit(1);
}

const [cmd, ...rest] = process.argv.slice(2);
switch (cmd) {
  case "up": {
    requireDocker();
    if (!supabaseEnv()) startSupabase(); else ok("Supabase ya estaba corriendo (para cambiar el correo de Auth: npm run stack:mail -- resend|mailpit)");
    const s = supabaseEnv(); if (!s) fail("No pude leer el estado de Supabase.");
    writeEnvFiles(s);
    run("docker", ["compose", "--env-file", ".env.docker", "up", "-d", "--build", "web"]);
    await health({ wait: true });
    console.log(`\nListo → App http://127.0.0.1:${WEB_PORT} · Studio ${s.STUDIO_URL} · Correo ${s.MAILPIT_URL}`);
    break;
  }
  case "down": {
    if (existsSync(ENV_DOCKER)) run("docker", ["compose", "--env-file", ".env.docker", "down"]);
    run("npx", ["supabase", "stop"]);
    ok("Stack detenido (los datos locales se conservan).");
    break;
  }
  case "sync-env": syncDockerEnv(); break;
  case "mail": {
    // Cambia cómo salen los correos de Auth reiniciando Supabase (los datos se conservan): resend = reales, mailpit = buzón local.
    const mode = rest[0];
    if (mode !== "resend" && mode !== "mailpit") fail("Uso: node scripts/stack.mjs mail <resend|mailpit>");
    requireDocker();
    run("npx", ["supabase", "stop"]);
    startSupabase(mode);
    ok(mode === "resend" ? "Correos de Auth por Resend (reales)." : "Correos de Auth a Mailpit (http://127.0.0.1:59324). Para volver a lo real: npm run stack:mail -- resend");
    break;
  }
  case "status": run("npx", ["supabase", "status"]); sh("docker", ["compose", "--env-file", ".env.docker", "ps"], { stdio: "inherit" }); break;
  case "health": await health(); break;
  case "reset-db": {
    // Descartable y local: recrea la base y reaplica migraciones + seed.
    if (!rest.includes("--yes")) fail("reset-db BORRA la base LOCAL y la reconstruye. Repetí con: npm run stack:reset-db -- --yes");
    run("npx", ["supabase", "db", "reset", "--local"]);
    break;
  }
  default: fail("Uso: node scripts/stack.mjs <up|down|status|health|sync-env|mail|reset-db>");
}
