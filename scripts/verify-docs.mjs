#!/usr/bin/env node
// Comprueba que la documentación de continuidad siga siendo cierta frente al código. Uso: npm run docs:check
// Verifica: enlaces markdown relativos, rutas citadas entre comillas invertidas, scripts de `npm run …` citados, que la tabla de
// migraciones de docs/PASE-A-PRODUCCION.md coincida (lista y orden) con supabase/migrations/, que las variables de entorno que
// lee el código estén en .env.example (y viceversa) y que no se haya colado un secreto o un correo real.
// MANTENIMIENTO: si agregás un documento nuevo, sumalo a DOCS. Sale con código 1 si algo no coincide.
import { readFileSync, existsSync, readdirSync, statSync } from "node:fs";
import { execSync } from "node:child_process";
import path from "node:path";

const DOCS = ["ESTADO-ACTUAL.md", "docs/PASE-A-PRODUCCION.md", "README.md", "AGENTS.md", "CLAUDE.md", "supabase/prod/README.md", "README-LOCAL.md", "docs/SEGURIDAD-CHECKLIST.md", "ENTREGA-Y-CONTINUIDAD.md", "PRODUCT.md", "SDD.md", "DESIGN.md"];
// ENTREGA-Y-CONTINUIDAD.md es un historial: los registros viejos citan archivos que luego se renombraron o borraron. Solo se verifica desde este registro en adelante.
const HISTORY_FROM = "### Registro 2026-12-05 · Landing con carrusel";
const SKIP_DIRS = new Set(["node_modules", ".next", ".git", "test-results", "playwright-report", ".playwright-admin", ".impeccable"]);
// Rutas que se citan a propósito aunque no existan en el repositorio (generadas, locales, o «no existe»).
const OK_MISSING = /^(\.env\.local|\.env\.docker|supabase\/\.temp\/project-ref|netlify\.toml|respaldo-|node_modules\/|\.playwright|design\/claude-design\/|src\/lib\/demo-data\.ts|src\/lib\/contact\.ts)/;

const names = new Set(), dirs = new Set(), rels = new Set();
(function walk(d) {
  for (const e of readdirSync(d)) {
    if (SKIP_DIRS.has(e)) continue;
    const p = path.join(d, e), rel = p.split(path.sep).join("/");
    rels.add(rel);
    if (statSync(p).isDirectory()) { dirs.add(rel); walk(p); } else names.add(e);
  }
})(".");
const dirSuffix = (s) => [...dirs].some((d) => d === s.replace(/\/$/, "") || d.endsWith("/" + s.replace(/\/$/, "")));

const pkg = JSON.parse(readFileSync("package.json", "utf8"));
let bad = 0;
const fail = (m) => { bad++; console.log("✗", m); };

for (const d of DOCS) {
  if (!existsSync(d)) { fail(`falta el documento ${d}`); continue; }
  let t = readFileSync(d, "utf8");
  const dir = path.dirname(d);
  if (d === "ENTREGA-Y-CONTINUIDAD.md" && t.includes(HISTORY_FROM)) t = t.slice(t.indexOf(HISTORY_FROM));
  for (const m of t.matchAll(/\]\(([^)#\s]+)(?:#[^)]*)?\)/g)) {
    const l = m[1];
    if (/^(https?:|mailto:)/.test(l)) continue;
    if (!existsSync(path.join(dir, decodeURI(l)))) fail(`${d}: enlace roto → ${l}`);
  }
  for (const m of t.matchAll(/`([^`\n]+)`/g)) {
    const s = m[1].replace(/:\d+$/, "");
    if (/[<>*{}|$]|\s|^\.\.\.|^--|=|^npm |^npx |^docker /.test(s) || /^https?:/.test(s)) continue;
    const isPath = /^(src|supabase|docs|design|tests|scripts|public)\//.test(s) || /^[A-Za-z0-9._()\[\]-]+\.(md|sql|mjs|ts|tsx|json|toml|yaml)$/.test(s);
    if (!isPath || OK_MISSING.test(s)) continue;
    const ok = existsSync(s) || existsSync(path.join(dir, s)) || (s.includes("/") ? (s.endsWith("/") ? dirSuffix(s) : [...rels].some((r) => r.endsWith("/" + s))) : names.has(s));
    if (!ok) fail(`${d}: ruta inexistente → ${s}`);
  }
  for (const m of t.matchAll(/npm run ([a-z0-9:-]+)/g)) if (!pkg.scripts[m[1]]) fail(`${d}: «npm run ${m[1]}» no existe en package.json`);
  for (const m of t.matchAll(/sb_secret_[A-Za-z0-9_-]+|eyJ[A-Za-z0-9_-]{20,}|AIza[0-9A-Za-z_-]{20,}|GOCSPX-[A-Za-z0-9_-]+|[A-Za-z0-9._+-]+@(?!cachorros\.test|example\.test|invalido\.test)[A-Za-z0-9.-]+\.[a-z]{2,}/g)) fail(`${d}: posible secreto o correo real → ${m[0].slice(0, 40)}`);
}

// Migraciones: la tabla del runbook = la carpeta, en el mismo orden.
const files = readdirSync("supabase/migrations").filter((f) => f.endsWith(".sql")).map((f) => f.replace(/\.sql$/, ""));
const run = readFileSync("docs/PASE-A-PRODUCCION.md", "utf8");
const rows = [...run.matchAll(/^\| \d+ \| `(\d{14}_[a-z0-9_]+)`/gm)].map((m) => m[1]);
for (const f of files) if (!rows.includes(f)) fail(`PASE-A-PRODUCCION: falta en la tabla la migración ${f}`);
for (const r of rows) if (!files.includes(r)) fail(`PASE-A-PRODUCCION: la tabla cita una migración que no existe → ${r}`);
if (JSON.stringify(rows) !== JSON.stringify(files)) fail("PASE-A-PRODUCCION: el orden de la tabla no coincide con la carpeta supabase/migrations/");
console.log(`migraciones: carpeta ${files.length} · tabla del runbook ${rows.length}`);

// Variables de entorno: lo que lee el código ⇄ lo que documenta .env.example.
let code;
try {
  code = new Set(execSync('grep -rhoE "process\\.env\\.[A-Z_0-9]+" src next.config.ts', { encoding: "utf8" }).split(/\r?\n/).map((l) => l.replace("process.env.", "").trim()).filter(Boolean));
} catch { code = new Set(); console.log("(aviso) no se pudo ejecutar grep: se omite la comparación de variables de entorno"); }
code.delete("NODE_ENV");
const ex = readFileSync(".env.example", "utf8");
const doc = new Set([...ex.matchAll(/^#?\s*([A-Z][A-Z0-9_]+)=/gm)].map((m) => m[1]));
if (code.size) {
  for (const v of code) if (!doc.has(v)) fail(`.env.example: el código lee ${v} y no está documentada`);
  for (const v of doc) if (!code.has(v) && !/^(WEB_PORT|WEB_DEV_PORT|DEV_|MERCADOPAGO)/.test(v)) fail(`.env.example: ${v} no la lee el código`);
}
console.log(`variables de entorno: el código lee ${code.size} · documentadas ${doc.size}`);

console.log(bad ? `\n${bad} problema(s): corregí el documento (o el código) para que vuelvan a coincidir.` : "\n✔ la documentación coincide con el código");
process.exit(bad ? 1 : 0);
