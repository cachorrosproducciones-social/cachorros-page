#!/usr/bin/env node
// Programador LOCAL: pregunta cada minuto si hay algo pendiente y, si lo hay, llama a las tareas de fondo (igual que el programador de producción).
//   npm run jobs:tick            (queda corriendo; Ctrl+C para detener)
//   npm run jobs:tick -- --once  (una sola pasada y sale)
// Sirve para comprobar que un pago se verifica aunque la persona haya cerrado la pantalla del pedido.
// Lee JOBS_SECRET y el puerto de .env.local; nunca los imprime. Solo apunta a esta máquina.
import { readFileSync } from "node:fs";

const env = Object.fromEntries(
  readFileSync(".env.local", "utf8").split(/\r?\n/).map((l) => l.match(/^([A-Z0-9_]+)=(.*)$/)).filter(Boolean).map((m) => [m[1], m[2].trim().replace(/^"|"$/g, "")]),
);
const secret = env.JOBS_SECRET;
if (!secret) { console.error("✗ Falta JOBS_SECRET en .env.local (npm run stack:up lo genera)."); process.exit(1); }
const base = `http://127.0.0.1:${env.WEB_PORT || 3000}`;
const once = process.argv.includes("--once");
const EVERY_MS = 60_000;

// Igual que el programador de producción (.github/workflows/jobs.yml): pregunta primero y solo actúa si hay algo pendiente.
async function call(method, job) {
  const res = await fetch(`${base}/api/jobs/${job}`, { method, headers: { Authorization: `Bearer ${secret}` }, signal: AbortSignal.timeout(30_000) });
  const body = await res.text();
  if (!res.ok) throw new Error(`${res.status} ${body.slice(0, 120)}`);
  return body;
}

async function tick() {
  const stamp = new Date().toLocaleTimeString("es-AR");
  try {
    const work = JSON.parse(await call("GET", "verificar"));
    console.log(`${stamp} · pendiente: ${JSON.stringify(work)}`);
    if (work.verification.due > 0) console.log(`${stamp} · verificar → ${(await call("POST", "verificar")).slice(0, 160)}`);
    if (work.emails > 0) console.log(`${stamp} · emails → ${(await call("POST", "emails")).slice(0, 160)}`);
  } catch (e) {
    console.log(`${stamp} · sin respuesta (${e instanceof Error ? e.message : e})`);
  }
}

await tick();
if (!once) setInterval(tick, EVERY_MS);
