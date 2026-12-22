#!/usr/bin/env node
// Publica en la base LOCAL la versión de los textos legales que rige en producción (privacidad y condiciones, misma versión).
//   npm run dev:legal -- 2026-12-16
// El TEXTO vive en src/app/(site)/{privacidad,condiciones}: es el mismo código en local y en producción. Esto solo registra qué
// versión rige (sin ella, nadie puede registrarse). Idempotente. Solo local. No borra versiones anteriores (las aceptadas están
// protegidas por clave foránea); `current_legal_version` toma la más reciente.
import { createClient } from "@supabase/supabase-js";
import { spawnSync } from "node:child_process";

const version = process.argv[2];
const fail = (m) => { console.error(`✗ ${m}`); process.exit(1); };
if (!version || !/^[A-Za-z0-9._-]{1,32}$/.test(version) || /borrador/i.test(version)) fail("Uso: npm run dev:legal -- <versión>  (p. ej. 2026-12-16; sin la palabra «borrador»)");

const r = spawnSync("npx", ["supabase", "status", "-o", "env"], { shell: true, encoding: "utf8" });
const env = Object.fromEntries(r.stdout.split(/\r?\n/).map((l) => l.match(/^([A-Z_]+)="?(.*?)"?$/)).filter(Boolean).map((m) => [m[1], m[2]]));
if (!env.API_URL) fail("Supabase local no está corriendo. Ejecutá: npm run stack:up");
if (!/127\.0\.0\.1|localhost/.test(env.API_URL)) fail("Este script solo corre contra Supabase local.");
const db = createClient(env.API_URL, env.SECRET_KEY ?? env.SERVICE_ROLE_KEY, { auth: { persistSession: false } });

// Rige desde el día de la versión en hora de Córdoba (la fecha del texto), no desde «ahora».
const since = /^\d{4}-\d{2}-\d{2}/.test(version) ? `${version.slice(0, 10)}T00:00:00-03:00` : new Date().toISOString();
const { error } = await db.from("legal_documents").upsert(
  [{ kind: "privacy", version, published_at: since }, { kind: "terms", version, published_at: since }],
  { onConflict: "kind,version", ignoreDuplicates: true },
);
if (error) fail(error.message);
for (const kind of ["privacy", "terms"]) console.log(`✓ ${kind}: vigente = ${(await db.rpc("current_legal_version", { p_kind: kind })).data}`);
