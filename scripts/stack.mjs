#!/usr/bin/env node
// Orquesta el stack local: Supabase (CLI) + Next.js (Compose). Funciona en Windows, macOS y Linux.
// Uso: node scripts/stack.mjs <up|down|status|health|reset-db [--yes]>
// Solo local: no toca ningún proyecto remoto. Nunca imprime claves.
import { spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { envExtras } from "./env-keep.mjs";

const root = path.resolve(import.meta.dirname, "..");
const ENV_LOCAL = path.join(root, ".env.local"); // Next.js en el host (npm run dev)
const ENV_DOCKER = path.join(root, ".env.docker"); // Compose (Next en contenedor)
const DB_CONTAINER = "supabase_db_cachorros-local";
const WEB_PORT = process.env.WEB_PORT ?? "3000";
const sh = (cmd, args, opts = {}) => spawnSync(cmd, args, { cwd: root, shell: true, encoding: "utf8", ...opts });
const run = (cmd, args) => { const r = sh(cmd, args, { stdio: "inherit" }); if (r.status !== 0) fail(`falló: ${cmd} ${args.join(" ")}`); };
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
  const api = new URL(s.API_URL);
  const key = s.PUBLISHABLE_KEY ?? s.ANON_KEY;
  const common = [
    `NEXT_PUBLIC_SITE_URL=http://127.0.0.1:${WEB_PORT}`,
    `NEXT_PUBLIC_SUPABASE_URL=${s.API_URL}`,
    `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=${key}`,
    `WEB_PORT=${WEB_PORT}`,
  ];
  // Solo servidor: clave de servicio local (subida de comprobantes y URLs firmadas) y datos de pago de EJEMPLO.
  const serverOnly = [
    `SUPABASE_SECRET_KEY=${s.SECRET_KEY ?? s.SERVICE_ROLE_KEY ?? ""}`,
    "PAYMENT_HOLDER=Titular de ejemplo",
    "PAYMENT_ALIAS=cachorros.demo",
    "MAIL_ADAPTER=mailpit",
    `JOBS_SECRET=${randomBytes(24).toString("hex")}`,
  ];
  const mailpit = s.MAILPIT_URL ? new URL(s.MAILPIT_URL) : null;
  const head = "# Generado por scripts/stack.mjs. Valores LOCALES de desarrollo. No versionar.";
  // Next en el host alcanza Supabase por 127.0.0.1; el contenedor, por la puerta de enlace del host.
  const lines = (extra, mail) => [head, ...common, extra, ...serverOnly, `MAILPIT_URL=${mail}`].join("\n") + "\n";
  // Lo que carga la persona (DEV_*, GOOGLE_*, MP_*) vive en .env.local: regenerar el resto no debe borrarlo.
  const extras = envExtras(existsSync(ENV_LOCAL) ? readFileSync(ENV_LOCAL, "utf8") : "", () => randomBytes(32).toString("hex"));
  const append = (txt, more) => txt + more.map((line) => `${line}\n`).join("");
  writeFileSync(ENV_LOCAL, append(lines(`SUPABASE_URL_INTERNAL=${s.API_URL}`, s.MAILPIT_URL), extras.local));
  writeFileSync(ENV_DOCKER, append(lines(`SUPABASE_URL_INTERNAL=http://host.docker.internal:${api.port}`, `http://host.docker.internal:${mailpit?.port ?? 59324}`), extras.docker));
  ok(".env.local (host) y .env.docker (contenedor) generados, sin claves de servicio");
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
    if (!supabaseEnv()) run("npx", ["supabase", "start"]); else ok("Supabase ya estaba corriendo");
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
  case "status": run("npx", ["supabase", "status"]); sh("docker", ["compose", "--env-file", ".env.docker", "ps"], { stdio: "inherit" }); break;
  case "health": await health(); break;
  case "reset-db": {
    // Descartable y local: recrea la base y reaplica migraciones + seed.
    if (!rest.includes("--yes")) fail("reset-db BORRA la base LOCAL y la reconstruye. Repetí con: npm run stack:reset-db -- --yes");
    run("npx", ["supabase", "db", "reset", "--local"]);
    break;
  }
  default: fail("Uso: node scripts/stack.mjs <up|down|status|health|reset-db>");
}
