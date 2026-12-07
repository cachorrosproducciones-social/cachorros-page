import { expect, test, type Page } from "@playwright/test";
import { adminClient, createTestEvent, createUser, deleteUser, dropTestEvent, reserveAs, type TestUser } from "../helpers/local";
import { loginUI, loginStaffUI } from "./helpers";

// T03/T04/T05 (interfaz): reserva real, comprobante privado, conciliación manual y control de acceso. Contra Auth, Postgres y Storage reales.

// PNG 1×1 válido y completo (termina en IEND).
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==", "base64");
const PDF = Buffer.from("%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n");

async function reserveViaUI(page: Page, slug = "noche-de-salsa-y-bachata") {
  await page.goto(`/comprar/${slug}`);
  await page.getByRole("button", { name: /Reservar y pagar/ }).click();
  await page.waitForURL(/\/cuenta\/pedidos\/[A-Z0-9]{8}$/, { timeout: 20000 });
  return page.url().split("/").pop()!;
}

async function upload(page: Page, file: { name: string; mimeType: string; buffer: Buffer }) {
  await page.locator("#comprobante").setInputFiles(file);
  await page.getByRole("button", { name: /Enviar comprobante|Reintentar subida/ }).click();
}

test.describe("compra y comprobante (comprador)", () => {
  let buyer: TestUser;
  test.beforeEach(async () => { buyer = await createUser(); });
  test.afterEach(async () => { await deleteUser(buyer.id); });

  test("elegir cantidad → reservar → cuenta regresiva y datos de pago → comprobante → «En revisión» que persiste al recargar", async ({ page }) => {
    await loginUI(page, buyer, "/comprar/noche-de-salsa-y-bachata");
    await expect(page.getByText("$ 24.000").first()).toBeVisible(); // 2 × $ 12.000 por defecto
    await page.getByRole("button", { name: "Una más" }).click();
    await expect(page.getByText("$ 36.000").first()).toBeVisible();
    await page.getByRole("button", { name: "Una menos" }).click();
    const code = await reserveViaUI(page);

    await expect(page.getByRole("heading", { name: `Pedido #${code}` })).toBeVisible();
    await expect(page.getByRole("timer")).toContainText(/\d\d:\d\d/);
    await expect(page.getByRole("heading", { name: /Transferí \$ 24\.000/ })).toBeVisible();
    await expect(page.getByText("cachorros.demo")).toBeVisible();
    await expect(page.getByText("Reservado").first()).toBeVisible();

    await upload(page, { name: "comprobante.png", mimeType: "image/png", buffer: PNG });
    await expect(page.getByText("Comprobante recibido.").first()).toBeVisible({ timeout: 20000 });
    await expect(page.getByText("En revisión").first()).toBeVisible();

    await page.reload(); // el estado vive en el servidor, no en el navegador
    await expect(page.getByText("En revisión").first()).toBeVisible();
    await expect(page.getByRole("img", { name: /Código QR/ })).toHaveCount(0); // sin QR hasta confirmar
    await expect(page.getByRole("button", { name: /Enviar comprobante/ })).toHaveCount(0); // ya no se adjunta otro
  });

  test("el servidor rechaza por contenido: un ejecutable con nombre .png, un archivo truncado y uno enorme", async ({ page }) => {
    await loginUI(page, buyer);
    await reserveViaUI(page);

    await upload(page, { name: "foto.png", mimeType: "image/png", buffer: Buffer.from("MZ\x90\x00 esto no es una imagen") });
    await expect(page.getByRole("alert").filter({ hasText: "Ese formato no sirve" })).toBeVisible({ timeout: 15000 });

    await upload(page, { name: "cortado.png", mimeType: "image/png", buffer: PNG.subarray(0, 40) });
    await expect(page.getByRole("alert").filter({ hasText: "incompleto o dañado" })).toBeVisible({ timeout: 15000 });

    await page.locator("#comprobante").setInputFiles({ name: "enorme.png", mimeType: "image/png", buffer: Buffer.alloc(5 * 1024 * 1024 + 1) });
    await expect(page.getByRole("alert").filter({ hasText: "pesa más de 5 MB" })).toBeVisible();

    // Tras los errores el pedido sigue reservado y se puede reintentar con un archivo válido (PDF).
    await upload(page, { name: "ok.pdf", mimeType: "application/pdf", buffer: PDF });
    await expect(page.getByText("Comprobante recibido.").first()).toBeVisible({ timeout: 20000 });
  });

  test("dos toques seguidos al reservar crean un solo pedido (idempotencia)", async ({ page }) => {
    await loginUI(page, buyer, "/comprar/noche-de-salsa-y-bachata");
    const button = page.getByRole("button", { name: /Reservar y pagar/ });
    await button.dblclick();
    await page.waitForURL(/\/cuenta\/pedidos\/[A-Z0-9]{8}$/, { timeout: 20000 });
    const { data } = await adminClient().from("orders").select("id").eq("user_id", buyer.id);
    expect(data).toHaveLength(1);
  });

  test("una reserva vencida se muestra vencida y admite comprobante tardío como excepción", async ({ page }) => {
    const { id, code } = await reserveAs(buyer);
    await adminClient().from("orders").update({ expires_at: new Date(Date.now() - 60_000).toISOString() }).eq("id", id);
    await loginUI(page, buyer, `/cuenta/pedidos/${code}`);
    await expect(page.getByText("La reserva venció.")).toBeVisible();
    await upload(page, { name: "tarde.png", mimeType: "image/png", buffer: PNG });
    await expect(page.getByText("Comprobante recibido.").first()).toBeVisible({ timeout: 20000 });
    await expect(page.getByText("envío tardío").first()).toBeVisible();
  });

  test("sin cupo: otra persona ve «agotadas» y no puede reservar el último lugar", async ({ page }) => {
    const T = await createTestEvent({ quota: 1 });
    const other = await createUser();
    try {
      await reserveAs(other, T.slug, 1);
      await loginUI(page, buyer, `/comprar/${T.slug}`);
      await expect(page.getByText(/Se agotaron las entradas/)).toBeVisible();
      await expect(page.getByRole("button", { name: /Reservar y pagar/ })).toHaveCount(0);
    } finally {
      await deleteUser(other.id);
      await dropTestEvent(T.eventId);
    }
  });
});

test.describe("aislamiento del pedido y del comprobante", () => {
  test("otra persona no ve el pedido ni el comprobante; sin sesión no se sube ni se descarga", async ({ page, request, browser }) => {
    const owner = await createUser();
    const intruder = await createUser();
    try {
      const { code } = await reserveAs(owner);
      const ctx = await browser.newContext();
      const p = await ctx.newPage();
      await loginUI(p, intruder);
      expect((await p.goto(`/cuenta/pedidos/${code}`))?.status()).toBe(404);
      expect((await p.request.get(`/api/admin/comprobante/${code}`)).status()).toBe(404);
      expect((await p.request.post(`/api/pedidos/${code}/comprobante`, { multipart: { file: { name: "x.png", mimeType: "image/png", buffer: PNG } } })).status()).toBe(404);
      await ctx.close();

      expect((await request.post(`/api/pedidos/${code}/comprobante`, { multipart: { file: { name: "x.png", mimeType: "image/png", buffer: PNG } } })).status()).toBe(401);
      expect((await request.get(`/api/admin/comprobante/${code}`)).status()).toBe(401);
      await page.goto("/ingresar"); // la página se usa solo para que el fixture exista
    } finally {
      await Promise.all([deleteUser(owner.id), deleteUser(intruder.id)]);
    }
  });

  test("el comprobante se sirve con una URL firmada de vida corta solo a su titular", async ({ page }) => {
    const owner = await createUser();
    try {
      await loginUI(page, owner, "/comprar/noche-de-salsa-y-bachata");
      const code = await reserveViaUI(page);
      await upload(page, { name: "ok.png", mimeType: "image/png", buffer: PNG });
      await expect(page.getByText("Comprobante recibido.").first()).toBeVisible({ timeout: 20000 });

      const res = await page.request.get(`/api/admin/comprobante/${code}`, { maxRedirects: 0 });
      expect(res.status()).toBe(302);
      expect(res.headers()["cache-control"]).toContain("no-store");
      const target = res.headers().location!;
      expect(target).toContain("/storage/v1/object/sign/comprobantes/");
      expect(target).toContain("token=");
      expect(target).not.toContain("host.docker.internal"); // la URL es alcanzable desde el navegador
      const file = await page.request.get(target);
      expect(file.status()).toBe(200);
      expect(file.headers()["content-type"]).toContain("image/png");
      // Sin el token, el objeto no es público.
      const bare = await page.request.get(target.split("?")[0]!.replace("/sign/", "/public/"));
      expect([400, 404]).toContain(bare.status());
    } finally {
      await deleteUser(owner.id);
    }
  });
});

test.describe("conciliación manual (personal de pagos)", () => {
  let buyer: TestUser;
  let pay: TestUser;
  test.beforeEach(async () => { [buyer, pay] = await Promise.all([createUser(), createUser({ role: "payments" })]); });
  test.afterEach(async () => { await Promise.all([deleteUser(buyer.id), deleteUser(pay.id)]); });

  async function buyerSubmitsProof(page: Page) {
    await loginUI(page, buyer, "/comprar/noche-de-salsa-y-bachata");
    const code = await reserveViaUI(page);
    await upload(page, { name: "ok.png", mimeType: "image/png", buffer: PNG });
    await expect(page.getByText("Comprobante recibido.").first()).toBeVisible({ timeout: 20000 });
    await page.context().clearCookies();
    return code;
  }

  test("el personal ve la cola, exige importe exacto y confirma; el comprador ve el pago confirmado", async ({ page }) => {
    const code = await buyerSubmitsProof(page);
    await loginStaffUI(page, pay, "/admin");
    await page.getByRole("button", { name: new RegExp(`#${code}`) }).click();
    await expect(page.getByRole("link", { name: /Ver comprobante/ })).toHaveAttribute("href", `/api/admin/comprobante/${code}`);

    // Falta el movimiento, importe distinto y luego correcto.
    await page.getByRole("button", { name: "Confirmar", exact: true }).click();
    await expect(page.getByText("Cargá el ID del movimiento")).toBeVisible();
    await page.getByLabel("ID del movimiento").fill(`MOV-${code}`);
    await page.getByLabel("Monto asentado (ARS)").fill("23.999");
    await page.getByLabel(/Fecha asentada/).fill("2026-12-12T21:10");
    await page.getByRole("button", { name: "Confirmar", exact: true }).click();
    await expect(page.getByRole("alert").filter({ hasText: "no coincide exacto" })).toBeVisible();
    await page.getByLabel("Monto asentado (ARS)").fill("24.000");
    await page.getByRole("button", { name: "Confirmar", exact: true }).click();
    await expect(page.getByText(`Pedido #${code} confirmado.`)).toBeVisible({ timeout: 15000 });
    await expect(page.getByRole("button", { name: new RegExp(`#${code}`) })).toHaveCount(0); // sale de la cola

    await page.context().clearCookies();
    await loginUI(page, buyer, `/cuenta/pedidos/${code}`);
    await expect(page.getByText("Pago confirmado.")).toBeVisible();
  });

  test("observar exige motivo y el comprador lo ve y puede corregir", async ({ page }) => {
    const code = await buyerSubmitsProof(page);
    await loginStaffUI(page, pay, "/admin");
    await page.getByRole("button", { name: new RegExp(`#${code}`) }).click();
    await page.getByLabel("Observar · pedir corrección").check();
    await page.getByRole("button", { name: "Observar", exact: true }).click();
    await expect(page.getByText("Escribí el motivo")).toBeVisible();
    await page.getByLabel(/Justificación/).fill("La imagen está cortada, subila completa");
    await page.getByRole("button", { name: "Observar", exact: true }).click();
    await expect(page.getByText(`Pedido #${code} observado`)).toBeVisible({ timeout: 15000 });

    await page.context().clearCookies();
    await loginUI(page, buyer, `/cuenta/pedidos/${code}`);
    await expect(page.getByText("La imagen está cortada, subila completa")).toBeVisible();
    await upload(page, { name: "corregido.pdf", mimeType: "application/pdf", buffer: PDF });
    await expect(page.getByText("Comprobante recibido.").first()).toBeVisible({ timeout: 20000 });
  });

  test("un movimiento no acredita dos pedidos", async ({ page }) => {
    const code1 = await buyerSubmitsProof(page);
    const buyer2 = await createUser();
    try {
      await loginUI(page, buyer2, "/comprar/noche-de-salsa-y-bachata");
      const code2 = await reserveViaUI(page);
      await upload(page, { name: "ok.png", mimeType: "image/png", buffer: PNG });
      await expect(page.getByText("Comprobante recibido.").first()).toBeVisible({ timeout: 20000 });
      await page.context().clearCookies();

      const shared = `MOV-COMPARTIDO-${code1}`; // único por corrida: los 4 navegadores corren en paralelo
      await loginStaffUI(page, pay, "/admin");
      for (const [code, expectOk] of [[code1, true], [code2, false]] as const) {
        await page.getByRole("button", { name: new RegExp(`#${code}`) }).click();
        await page.getByLabel("ID del movimiento").fill(shared);
        await page.getByLabel("Monto asentado (ARS)").fill("24.000");
        await page.getByLabel(/Fecha asentada/).fill("2026-12-12T21:10");
        await page.getByRole("button", { name: "Confirmar", exact: true }).click();
        if (expectOk) await expect(page.getByText(`Pedido #${code} confirmado.`)).toBeVisible({ timeout: 15000 });
        else await expect(page.getByRole("alert").filter({ hasText: "ya acreditó otro pedido" })).toBeVisible({ timeout: 15000 });
      }
    } finally {
      await deleteUser(buyer2.id);
    }
  });
});
