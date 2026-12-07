#!/usr/bin/env node
// Prueba de carga LOCAL sobre las operaciones críticas, con sesiones independientes. Uso: npm run load:test [-- --buyers=60 --doors=8]
// Volumen de REFERENCIA (supuesto hasta que Cachorros acuerde uno): 60 personas comprando a la vez al abrir la venta y
// 300 ingresos en una hora con 8 puntos de lectura. Escribe docs/evidencia/F06-carga.md. Solo local; limpia todo al terminar.
import { createClient } from "@supabase/supabase-js";
import { randomUUID } from "node:crypto";
import { execFile, spawnSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";

const arg = (k, d) => Number((process.argv.find((a) => a.startsWith(`--${k}=`)) ?? "").split("=")[1] ?? d) || d;
const BUYERS = arg("buyers", 60), DOORS = arg("doors", 8), READS = arg("reads", 300);
const PASSWORD = "Prueba-Carga-2026!";

const r = spawnSync("npx", ["supabase", "status", "-o", "env"], { shell: true, encoding: "utf8" });
const env = Object.fromEntries(r.stdout.split(/\r?\n/).map((l) => l.match(/^([A-Z_]+)="?(.*?)"?$/)).filter(Boolean).map((m) => [m[1], m[2]]));
if (!env.API_URL || !/127\.0\.0\.1|localhost/.test(env.API_URL)) { console.error("✗ Solo contra Supabase local (npm run stack:up)."); process.exit(1); }
const KEY = env.PUBLISHABLE_KEY ?? env.ANON_KEY, SECRET = env.SECRET_KEY ?? env.SERVICE_ROLE_KEY;
const opts = { auth: { persistSession: false, autoRefreshToken: false } };
const admin = createClient(env.API_URL, SECRET, opts);
const mk = () => createClient(env.API_URL, KEY, opts);

const pct = (a, p) => { const s = [...a].sort((x, y) => x - y); return s.length ? Math.round(s[Math.min(s.length - 1, Math.floor((p / 100) * s.length))]) : 0; };
const stats = (a) => ({ n: a.length, p50: pct(a, 50), p95: pct(a, 95), p99: pct(a, 99), max: Math.round(Math.max(0, ...a)) });
const timed = async (fn) => { const t = performance.now(); const v = await fn(); return [performance.now() - t, v]; };
async function pool(items, size, fn) { const out = []; let i = 0; await Promise.all(Array.from({ length: Math.min(size, items.length) }, async () => { while (i < items.length) { const k = i++; out[k] = await fn(items[k], k); } })); return out; }

// Muestreo de CPU/memoria de contenedores durante la prueba.
const peaks = {};
// Asíncrono: un muestreo bloqueante frenaría al propio cliente de la prueba e inflaría las latencias medidas.
const sample = () => new Promise((resolve) => {
  execFile("docker", ["stats", "--no-stream", "--format", "{{.Name}}|{{.CPUPerc}}|{{.MemUsage}}"], { encoding: "utf8" }, (_e, out) => {
    for (const line of (out ?? "").split(String.fromCharCode(10))) {
      const [name, cpu, mem] = line.split("|");
      if (!name || !/cachorros/.test(name)) continue;
      const c = parseFloat(cpu); const m = parseFloat(mem);
      peaks[name] = { cpu: Math.max(peaks[name]?.cpu ?? 0, c || 0), memMiB: Math.max(peaks[name]?.memMiB ?? 0, m || 0) };
    }
    resolve();
  });
});
let sampling = true;
(async () => { while (sampling) { await sample(); await new Promise((r) => setTimeout(r, 2500)); } })();

const created = { users: [], event: null };
const result = { buyers: BUYERS, doors: DOORS, reads: READS };

try {
  // ---------- preparación
  const slug = `carga-${randomUUID().slice(0, 6)}`;
  const { data: ev } = await admin.from("events").insert({ slug, title: `Carga ${slug}`, starts_at: new Date(Date.now() + 400 * 86400_000).toISOString(), venue_id: "00000000-0000-4000-8000-000000000001", status: "published" }).select("id").single();
  created.event = ev.id;
  const { data: tt } = await admin.from("ticket_types").insert({ event_id: ev.id, name: "General" }).select("id").single();
  const { data: batch } = await admin.from("ticket_batches").insert({ ticket_type_id: tt.id, name: "T1", price_cents: 1_200_000, quota: BUYERS + 5 }).select("id").single();
  const { data: priv } = await admin.rpc("current_legal_version", { p_kind: "privacy" });
  const { data: terms } = await admin.rpc("current_legal_version", { p_kind: "terms" });
  const meta = { full_name: "Carga", accepted_privacy_version: priv, accepted_terms_version: terms };
  const mkUser = async (i, role) => {
    const email = `carga-${randomUUID().slice(0, 8)}@example.test`;
    const { data, error } = await admin.auth.admin.createUser({ email, password: PASSWORD, email_confirm: true, user_metadata: meta });
    if (error) throw error;
    created.users.push(data.user.id);
    if (role) await admin.from("staff_roles").insert({ user_id: data.user.id, role, event_id: role === "door" ? ev.id : null });
    return { id: data.user.id, email };
  };
  const buyers = await pool(Array.from({ length: BUYERS }), 10, (_, i) => mkUser(i));
  const doors = await pool(Array.from({ length: DOORS }), 10, (_, i) => mkUser(i, "door"));
  const payer = await mkUser(0, "payments");

  // ---------- inicio de sesión simultáneo (Auth)
  const sess = async (u) => { const db = mk(); const [ms, res] = await timed(() => db.auth.signInWithPassword({ email: u.email, password: PASSWORD })); if (res.error) throw res.error; return { db, ms, u }; };
  const logins = await Promise.all(buyers.map(sess));
  result.login = stats(logins.map((x) => x.ms));
  const doorDbs = await Promise.all(doors.map(sess));
  const payerDb = (await sess(payer)).db;

  // ---------- A) apertura de venta: todos reservan a la vez
  const reserve = await Promise.all(logins.map(async ({ db }) => { const [ms, res] = await timed(() => db.rpc("reserve_tickets", { p_event_id: ev.id, p_items: [{ batch_id: batch.id, quantity: 1 }], p_idempotency_key: randomUUID() })); return { ms, ok: !res.error, id: res.data, err: res.error?.message }; }));
  result.reserve = { ...stats(reserve.map((x) => x.ms)), ok: reserve.filter((x) => x.ok).length, errors: [...new Set(reserve.filter((x) => !x.ok).map((x) => x.err))] };
  const orderIds = reserve.filter((x) => x.ok).map((x) => x.id);

  // ---------- B) lecturas públicas con concurrencia (agenda por API y portada por HTTP)
  const anon = mk();
  const agendaLat = await pool(Array.from({ length: READS }), 50, async () => (await timed(() => anon.from("agenda").select("*"))) [0]);
  result.agendaApi = stats(agendaLat);
  const site = `http://127.0.0.1:${process.env.WEB_PORT ?? 3000}`;
  const httpLat = [];
  let httpErrors = 0;
  await pool(Array.from({ length: Math.min(READS, 200) }), 25, async () => { try { const [ms, res] = await timed(() => fetch(`${site}/eventos`)); if (!res.ok) httpErrors++; else httpLat.push(ms); } catch { httpErrors++; } });
  // Las primeras respuestas incluyen el arranque en frío del proceso (compilación de rutas, caché vacía): se informan aparte.
  const cold = httpLat.slice(0, 25), warm = httpLat.slice(25);
  result.agendaHttp = { ...stats(warm), errors: httpErrors };
  result.agendaHttpCold = stats(cold);

  // ---------- C) comprobante + conciliación de todos (pagos concilia; subidas en paralelo)
  const proofs = await Promise.all(logins.map(async ({ db }, i) => { const [ms, res] = await timed(() => db.rpc("attach_payment_proof", { p_order_id: orderIds[i], p_storage_path: `carga/${orderIds[i]}.png`, p_mime_type: "image/png", p_size_bytes: 1000 })); return { ms, ok: !res.error }; }));
  result.proof = { ...stats(proofs.map((x) => x.ms)), ok: proofs.filter((x) => x.ok).length };
  const rec = await pool(orderIds, 10, async (id) => { const [ms, res] = await timed(() => payerDb.rpc("reconcile_order", { p_order_id: id, p_decision: "confirmar", p_external_id: `MOV-${randomUUID().slice(0, 12)}`, p_amount_cents: 1_200_000, p_settled_at: new Date().toISOString() })); return { ms, ok: !res.error }; });
  result.reconcile = { ...stats(rec.map((x) => x.ms)), ok: rec.filter((x) => x.ok).length };

  // ---------- D) puerta: todos los tickets, varios escáneres a la vez; luego una segunda pasada (todos «ya usado»)
  const { data: allTickets } = await admin.from("tickets").select("code").eq("event_id", ev.id);
  const tickets = allTickets.slice(1); // el primero queda reservado para la carrera de un mismo QR
  const scanOnce = (code, k) => timed(() => doorDbs[k % doorDbs.length].db.rpc("validate_ticket", { p_event_id: ev.id, p_code: code }));
  const first = await pool(tickets, DOORS * 2, async (t, k) => { const [ms, res] = await scanOnce(t.code, k); return { ms, out: res.data?.[0]?.outcome, err: res.error?.message }; });
  result.scanFirst = { ...stats(first.map((x) => x.ms)), accepted: first.filter((x) => x.out === "aceptado").length, tickets: tickets.length, errors: first.filter((x) => x.err).length };
  const second = await pool(tickets, DOORS * 2, async (t, k) => { const [ms, res] = await scanOnce(t.code, k + 3); return { ms, out: res.data?.[0]?.outcome }; });
  result.scanSecond = { ...stats(second.map((x) => x.ms)), alreadyUsed: second.filter((x) => x.out === "ya_usado").length };
  // Mismo QR, todos los escáneres a la vez.
  const hot = allTickets[0].code;
  const racers = await Promise.all(doorDbs.map(({ db }) => db.rpc("validate_ticket", { p_event_id: ev.id, p_code: hot })));
  result.scanRace = { scanners: DOORS, accepted: racers.filter((x) => x.data?.[0]?.outcome === "aceptado").length };
} catch (e) {
  result.fatal = String(e?.message ?? e);
} finally {
  sampling = false;
  // ---------- limpieza
  if (created.event) {
    const { data: orders } = await admin.from("orders").select("id").eq("event_id", created.event);
    const ids = (orders ?? []).map((o) => o.id);
    if (ids.length) {
      const { data: t } = await admin.from("tickets").select("id").in("order_id", ids);
      const tids = (t ?? []).map((x) => x.id);
      if (tids.length) await admin.from("scans").delete().in("ticket_id", tids);
      await admin.from("scans").delete().eq("event_id", created.event);
      await admin.from("tickets").delete().in("order_id", ids);
      await admin.from("reconciliations").delete().in("order_id", ids);
      await admin.from("payment_movements").delete().in("order_id", ids);
      await admin.from("audit_log").delete().in("entity_id", ids);
      await admin.from("orders").delete().in("id", ids);
    }
    await admin.from("events").delete().eq("id", created.event);
  }
  for (const id of created.users) { const { data: u } = await admin.auth.admin.getUserById(id); if (u.user?.email) await admin.from("email_outbox").delete().eq("to_email", u.user.email); await admin.auth.admin.deleteUser(id); }
}

const row = (label, s, extra = "") => s ? `| ${label} | ${s.n} | ${s.p50} | ${s.p95} | ${s.p99} | ${s.max} | ${extra} |` : "";
const md = [
  `# Prueba de carga local · ${new Date().toISOString().slice(0, 10)}`,
  "",
  `**Volumen de referencia (supuesto, a confirmar con Cachorros):** ${BUYERS} personas comprando a la vez al abrir la venta, ${DOORS} puntos de lectura, ${READS} lecturas públicas. Máquina de desarrollo con Docker Desktop: sirve para comparar y detectar cuellos de botella, **no** como garantía del plan gratuito de Supabase/Netlify.`,
  "",
  result.fatal ? `> ⚠ La prueba terminó con error: ${result.fatal}\n` : "",
  "| Operación | n | p50 ms | p95 ms | p99 ms | máx ms | resultado |",
  "|---|---|---|---|---|---|---|",
  row("Inicio de sesión simultáneo (Auth)", result.login),
  row("Reservar (último cupo incluido)", result.reserve, result.reserve ? `${result.reserve.ok}/${BUYERS} reservas, errores: ${result.reserve.errors.join(", ") || "ninguno"}` : ""),
  row("Agenda por API (concurrencia 50)", result.agendaApi),
  row("Agenda por HTTP, primeras 25 respuestas (arranque en frío)", result.agendaHttpCold),
  row("Agenda por HTTP en régimen (concurrencia 25)", result.agendaHttp, result.agendaHttp ? `errores: ${result.agendaHttp.errors}` : ""),
  row("Adjuntar comprobante", result.proof, result.proof ? `${result.proof.ok}/${BUYERS}` : ""),
  row("Conciliar (confirmar + emitir tickets)", result.reconcile, result.reconcile ? `${result.reconcile.ok}/${BUYERS}` : ""),
  row("Puerta: primera lectura", result.scanFirst, result.scanFirst ? `aceptados ${result.scanFirst.accepted}/${result.scanFirst.tickets}, errores ${result.scanFirst.errors}` : ""),
  row("Puerta: segunda lectura (ya usado)", result.scanSecond, result.scanSecond ? `ya usado ${result.scanSecond.alreadyUsed}/${result.scanSecond.n}` : ""),
  "",
  result.scanRace ? `**Carrera de un mismo QR con ${result.scanRace.scanners} escáneres simultáneos:** ${result.scanRace.accepted} ingreso(s) aceptado(s) (debe ser exactamente 1).` : "",
  "",
  "**Pico de CPU y memoria por contenedor durante la prueba (muestreo cada 2,5 s):**",
  "",
  "| Contenedor | CPU máx % | Memoria máx MiB |",
  "|---|---|---|",
  ...Object.entries(peaks).map(([n, p]) => `| ${n} | ${p.cpu.toFixed(1)} | ${p.memMiB.toFixed(0)} |`),
  "",
].filter((l) => l !== undefined).join("\n");
mkdirSync("docs/evidencia", { recursive: true });
writeFileSync("docs/evidencia/F06-carga.md", md);
console.log(md);
process.exit(result.fatal ? 1 : 0);
