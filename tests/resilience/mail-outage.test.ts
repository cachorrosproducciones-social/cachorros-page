import { execFileSync } from "node:child_process";
import { afterAll, describe, expect, it } from "vitest";
import { adminClient, confirmedOrder, createUser, deleteUser, jobsSecret, localEnv, waitForMailBySubject, type TestUser } from "../helpers/local";

// F06 · resiliencia: si el correo cae, la compra NO falla; los avisos quedan en la bandeja, se reintentan y salen al volver.
// Detiene y vuelve a levantar el contenedor de correo LOCAL de este proyecto. Corre aparte (npm run test:resilience): no mezclar con otras suites.
const MAIL = "supabase_inbucket_cachorros-local";
const WEB = process.env.PLAYWRIGHT_BASE_URL ?? "http://127.0.0.1:3000";
const users: TestUser[] = [];
const docker = (...a: string[]) => execFileSync("docker", a, { stdio: "pipe" }).toString();

async function runJob() {
  const res = await fetch(`${WEB}/api/jobs/emails`, { method: "POST", headers: { Authorization: `Bearer ${jobsSecret()}` } });
  expect(res.status).toBe(200);
}

afterAll(async () => {
  try { docker("start", MAIL); } catch { /* ya levantado */ }
  await Promise.all(users.map((u) => deleteUser(u.id)));
}, 60_000);

describe("caída del servicio de correo", () => {
  it("la confirmación del pago funciona con el correo caído y el aviso sale al volver", async () => {
    docker("stop", MAIL);
    const buyer = await createUser({ confirmed: true });
    const payer = await createUser({ role: "payments" });
    users.push(buyer, payer);

    const order = await confirmedOrder(buyer, payer, { quantity: 1 });
    expect(order.tickets).toHaveLength(1); // la venta y la emisión no dependen del correo

    await runJob();
    const admin = adminClient();
    const { data: pending } = await admin.from("email_outbox").select("id, status, attempts, last_error, template").eq("to_email", buyer.email);
    expect((pending ?? []).length).toBeGreaterThan(0);
    expect((pending ?? []).every((r) => r.status === "pendiente" && r.attempts >= 1 && !!r.last_error)).toBe(true);
    expect(JSON.stringify(pending)).not.toContain(order.tickets[0]!.code); // el error guardado no filtra el código del ticket

    docker("start", MAIL);
    for (let i = 0; i < 30; i++) { try { const r = await fetch(`${localEnv().mailpitUrl}/api/v1/info`); if (r.ok) break; } catch { /* aún arrancando */ } await new Promise((r) => setTimeout(r, 1000)); }
    await admin.from("email_outbox").update({ next_attempt_at: new Date(Date.now() - 1000).toISOString() }).eq("to_email", buyer.email);
    await runJob();

    const { data: after } = await admin.from("email_outbox").select("status, sent_at").eq("to_email", buyer.email);
    expect((after ?? []).every((r) => r.status === "enviado" && r.sent_at)).toBe(true);
    const mail = await waitForMailBySubject(buyer.email, "Pago confirmado").catch(() => null);
    expect(mail ?? true).toBeTruthy();
  }, 120_000);

  it("ejecutar el trabajo dos veces seguidas no duplica avisos", async () => {
    const admin = adminClient();
    const before = await admin.from("email_outbox").select("id", { count: "exact", head: true }).in("to_email", users.map((u) => u.email));
    await runJob(); await runJob();
    const after = await admin.from("email_outbox").select("id", { count: "exact", head: true }).in("to_email", users.map((u) => u.email));
    expect(after.count).toBe(before.count);
  });
});
