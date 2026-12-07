import { expect, test } from "@playwright/test";
import { createUser, deleteUser, reserveAs, type TestUser } from "../helpers/local";
import { loginUI } from "./helpers";

// F06 · controles de CALIDAD-Y-DESPLIEGUE.md → «Controles de seguridad»: cabeceras, CSP, orígenes, límites de frecuencia, cookies.

test.describe("cabeceras y CSP", () => {
  for (const route of ["/", "/eventos", "/registro"]) {
    test(`${route}: CSP con nonce y cabeceras de endurecimiento`, async ({ request }) => {
      const res = await request.get(route);
      const h = res.headers();
      const csp = h["content-security-policy"] ?? "";
      expect(csp).toMatch(/script-src 'self' 'nonce-[A-Za-z0-9+/=]+' 'strict-dynamic'/);
      expect(csp).toContain("object-src 'none'");
      expect(csp).toContain("frame-ancestors 'none'");
      expect(csp).toContain("base-uri 'self'");
      expect(csp).toContain("form-action 'self'");
      expect(csp).not.toMatch(/script-src[^;]*'unsafe-inline'/);
      expect(csp).not.toMatch(/script-src[^;]*'unsafe-eval'/); // la build de producción no lo necesita
      expect(h["x-content-type-options"]).toBe("nosniff");
      expect(h["x-frame-options"]).toBe("DENY");
      expect(h["referrer-policy"]).toBe("strict-origin-when-cross-origin");
      expect(h["permissions-policy"]).toContain("camera=(self)");
      expect(h["permissions-policy"]).toContain("microphone=()");
      expect(h["x-powered-by"]).toBeUndefined();
    });
  }

  test("el nonce cambia en cada pedido y el HTML lo aplica a los scripts del framework", async ({ request }) => {
    const [a, b] = [await request.get("/"), await request.get("/")];
    const nonce = (r: typeof a) => /'nonce-([^']+)'/.exec(r.headers()["content-security-policy"] ?? "")?.[1];
    expect(nonce(a)).toBeTruthy();
    expect(nonce(a)).not.toBe(nonce(b));
    const html = await a.text();
    expect(html).toContain(`nonce="${nonce(a)}"`);
  });

  test("HTML inyectado con un controlador en línea (XSS clásico) no ejecuta nada y el navegador reporta la violación", async ({ page }) => {
    await page.goto("/");
    const blocked = await page.evaluate(() => new Promise<boolean>((resolve) => {
      const w = window as unknown as { __pwned?: boolean };
      let violated = false;
      document.addEventListener("securitypolicyviolation", () => { violated = true; });
      w.__pwned = false;
      const host = document.createElement("div");
      host.innerHTML = '<img src="x:invalido" onerror="window.__pwned = true">'; // lo que haría un XSS reflejado o almacenado
      document.body.appendChild(host);
      setTimeout(() => resolve(violated && !w.__pwned), 500);
    }));
    expect(blocked).toBe(true);
  });

  test("la sesión viaja en una cookie SameSite=Lax de ruta raíz", async ({ page, context, browserName }) => {
    test.skip(browserName === "webkit", "Playwright WebKit no informa SameSite de forma fiable; Chromium y Firefox sí lo verifican.");
    const u = await createUser();
    try {
      await loginUI(page, u);
      const c = (await context.cookies()).find((x) => x.name.startsWith("sb-cachorros-auth-token"));
      expect(c).toBeTruthy();
      expect(c!.sameSite).toBe("Lax");
      expect(c!.path).toBe("/");
    } finally { await deleteUser(u.id); }
  });
});

test.describe("orígenes y límites de frecuencia", () => {
  let buyer: TestUser;
  test.beforeAll(async () => { buyer = await createUser(); });
  test.afterAll(async () => { await deleteUser(buyer.id); });

  test("mutaciones con sesión desde otro origen se rechazan (comprobante y cierre de sesión)", async ({ page }) => {
    const { code } = await reserveAs(buyer);
    await loginUI(page, buyer);
    const evil = { origin: "https://evil.example" };
    expect((await page.request.post(`/api/pedidos/${code}/comprobante`, { headers: evil, multipart: { file: { name: "x.png", mimeType: "image/png", buffer: Buffer.from("x") } } })).status()).toBe(403);
    expect((await page.request.post("/auth/logout", { headers: evil })).status()).toBe(403);
  });

  test("cerrar sesión funciona entrando por localhost (otra dirección del mismo sitio) y vuelve a la misma dirección", async ({ browser, browserName }) => {
    test.skip(browserName === "webkit", "WebKit trata localhost con reglas propias de cookies seguras");
    const ctx = await browser.newContext({ baseURL: "http://localhost:3000" });
    const page = await ctx.newPage();
    try {
      await loginUI(page, buyer);
      await page.goto("/cuenta");
      await page.getByRole("button", { name: "Cerrar sesión" }).click();
      await page.waitForURL("http://localhost:3000/");
      await expect(page.getByText("Origen no permitido")).toHaveCount(0);
      await page.goto("/cuenta");
      await expect(page).toHaveURL(/\/ingresar/); // ya no hay sesión
    } finally { await ctx.close(); }
  });

  test("la carga de comprobantes tiene límite por persona (compartido en la base): el séptimo intento en un minuto recibe 429", async ({ page }) => {
    const u = await createUser();
    try {
      const { code } = await reserveAs(u);
      await loginUI(page, u);
      const statuses: number[] = [];
      for (let i = 0; i < 7; i++) statuses.push((await page.request.post(`/api/pedidos/${code}/comprobante`, { multipart: { file: { name: "x.txt", mimeType: "text/plain", buffer: Buffer.from("no es una imagen") } } })).status());
      expect(statuses.slice(0, 6).every((s) => s === 415)).toBe(true); // rechazados por contenido, pero contados
      expect(statuses[6]).toBe(429);
    } finally { await deleteUser(u.id); }
  });

  test("los endpoints de mantenimiento exigen el token del programador", async ({ request }) => {
    expect((await request.post("/api/jobs/cleanup")).status()).toBe(401);
    expect((await request.post("/api/jobs/cleanup", { headers: { Authorization: "Bearer incorrecto" } })).status()).toBe(401);
    expect((await request.post("/api/jobs/emails", { headers: { Authorization: "Bearer " } })).status()).toBe(401);
  });
});

test.describe("mantenimiento programado", () => {
  test("la retención borra comprobantes de pedidos nunca confirmados y conserva los de los confirmados", async ({ request }) => {
    const { adminClient, clientAs, confirmedOrder, jobsSecret } = await import("../helpers/local");
    const [buyer, payer, buyer2] = await Promise.all([createUser(), createUser({ role: "payments" }), createUser()]);
    try {
      // Pedido rechazado con comprobante viejo + pedido confirmado con comprobante viejo.
      const rejected = await reserveAs(buyer);
      const db = await clientAs(buyer);
      await db.rpc("attach_payment_proof", { p_order_id: rejected.id, p_storage_path: `${rejected.id}/viejo.png`, p_mime_type: "image/png", p_size_bytes: 10 });
      expect((await (await clientAs(payer)).rpc("reconcile_order", { p_order_id: rejected.id, p_decision: "rechazar", p_reason: "No coincide con ningún movimiento" })).error).toBeNull();
      const kept = await confirmedOrder(buyer2, payer);
      await adminClient().from("payment_proofs").update({ created_at: new Date(Date.now() - 200 * 86400_000).toISOString() }).in("order_id", [rejected.id, kept.id]);

      const res = await request.post("/api/jobs/cleanup", { headers: { Authorization: `Bearer ${jobsSecret()}` } });
      expect(res.status()).toBe(200);
      const body = await res.json();
      expect(body.proofsDeleted).toBeGreaterThanOrEqual(1);
      expect((await adminClient().from("payment_proofs").select("id").eq("order_id", rejected.id)).data).toHaveLength(0);
      expect((await adminClient().from("payment_proofs").select("id").eq("order_id", kept.id)).data).toHaveLength(1); // confirmado: se conserva
      expect((await adminClient().from("audit_log").select("id").eq("action", "comprobante_eliminado_por_retencion")).data!.length).toBeGreaterThanOrEqual(1);
    } finally {
      await Promise.all([deleteUser(buyer.id), deleteUser(payer.id), deleteUser(buyer2.id)]);
    }
  });

  test("el procesador de correo con token válido responde y no falla", async ({ request }) => {
    const { jobsSecret } = await import("../helpers/local");
    const res = await request.post("/api/jobs/emails", { headers: { Authorization: `Bearer ${jobsSecret()}` } });
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(typeof body.sent).toBe("number");
  });
});
