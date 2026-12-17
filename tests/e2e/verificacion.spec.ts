import { randomInt, randomUUID } from "node:crypto";
import { createServer, type Server } from "node:http";
import { expect, test, type Browser, type Page } from "@playwright/test";
import { createTestEvent, createUser, deleteUser, dropTestEvent, reserveAs, type TestUser } from "../helpers/local";
import { loginUI } from "./helpers";

/**
 * Verificación de transferencias contra un Mercado Pago SIMULADO (nada sale a internet): comprar → informar el número de operación →
 * el servidor encuentra el pago → confirma solo → una entrada con QR por cada entrada comprada.
 *
 * Solo corre si el servidor de la app se levantó apuntando al simulador (ver «Probar la verificación de transferencias» en la sección 2 de ESTADO-ACTUAL.md; un proyecto de Playwright por vez, el simulador usa un puerto fijo):
 *   MERCADOPAGO_ACCESS_TOKEN=simulado MERCADOPAGO_AUTO_CONFIRM=on MERCADOPAGO_API_URL=http://127.0.0.1:59711 npx next start --hostname 127.0.0.1 --port 3005
 *   PLAYWRIGHT_BASE_URL=http://127.0.0.1:3005 PLAYWRIGHT_NO_SERVER=1 MP_SIMULATOR=1 npx playwright test verificacion --project=desktop-chromium
 */
const PORT = 59711;
const ACCOUNT = 4242;

test.skip(!process.env.MP_SIMULATOR, "Requiere un servidor apuntando al simulador de Mercado Pago (MP_SIMULATOR=1).");
test.describe.configure({ mode: "serial" });

let sim: Server;
let payments: Record<string, unknown>[] = [];

/** Un ingreso por transferencia bancaria con la forma real de la API (account_fund por CVU). */
function transfer(amountPeso: number, operation: string) {
  return {
    id: randomInt(100_000_000_000, 999_999_999_999), status: "approved", operation_type: "account_fund", payment_method_id: "cvu", currency_id: "ARS",
    transaction_amount: amountPeso, date_created: new Date().toISOString(), date_approved: new Date().toISOString(), collector_id: ACCOUNT,
    transaction_details: { bank_transfer_id: randomInt(100_000_000_000, 999_999_999_999), transaction_id: operation },
    point_of_interaction: { transaction_data: { e2e_id: operation } },
  };
}

/** Un código de 22 caracteres como el de las transferencias entre bancos (único por prueba). */
const operationCode = () => randomUUID().replace(/-/g, "").slice(0, 22).toUpperCase();

test.beforeAll(async () => {
  sim = createServer((req, res) => {
    res.setHeader("Content-Type", "application/json");
    if (req.url?.startsWith("/users/me")) return void res.end(JSON.stringify({ id: ACCOUNT }));
    if (req.url?.startsWith("/v1/payments/search")) return void res.end(JSON.stringify({ results: payments, paging: { total: payments.length } }));
    res.statusCode = 404;
    res.end("{}");
  });
  await new Promise<void>((ok) => sim.listen(PORT, "127.0.0.1", ok));
});
test.afterAll(async () => { await new Promise((ok) => sim.close(ok)); });

// Evento propio de la prueba: 2 entradas × $ 12.000 = $ 24.000 (la semilla de ejemplo ya no está en la base local).
let event: Awaited<ReturnType<typeof createTestEvent>>;
test.beforeAll(async () => { event = await createTestEvent({ quota: 30, priceCents: 1_200_000 }); });
test.afterAll(async () => { await dropTestEvent(event.eventId); });

let buyer: TestUser;
test.beforeEach(async () => { buyer = await createUser(); payments = []; });
test.afterEach(async () => { await deleteUser(buyer.id); });

async function reserve(page: Page) {
  await page.goto(`/comprar/${event.slug}`);
  await page.getByRole("button", { name: /Reservar y pagar/ }).click();
  await page.waitForURL(/\/cuenta\/pedidos\/[A-Z0-9]{8}$/, { timeout: 20000 });
  await expect(page.getByRole("heading", { name: /Transferí \$ 24\.000/ })).toBeVisible(); // 2 entradas × $ 12.000
}

/** Los QR están en «Mi cuenta → Mis entradas»: una tarjeta por entrada confirmada. */
async function expectQrs(page: Page, count: number) {
  await page.goto("/cuenta");
  await expect(page.getByRole("img", { name: /Código QR de la entrada/ })).toHaveCount(count);
}

async function verify(page: Page, operation: string) {
  await page.locator("#numero").fill(operation);
  await page.getByRole("button", { name: "Verificar mi pago" }).click();
}

test("la transferencia llega, se confirma sola y salen dos QR (uno por entrada)", async ({ page }) => {
  const operation = operationCode();
  await loginUI(page, buyer);
  await reserve(page);
  await expectQrs(page, 0); // sin pago, sin QR
  await page.goBack();

  payments = [transfer(24000, operation)];
  await verify(page, operation);

  await expect(page.getByText("Pago confirmado.")).toBeVisible({ timeout: 30000 });
  await expectQrs(page, 2);
});

test("un número que no existe en la cuenta no genera QR: queda buscando", async ({ page }) => {
  await loginUI(page, buyer);
  await reserve(page);

  payments = [transfer(24000, operationCode())]; // hay un pago por el mismo importe, pero con otro número
  await verify(page, operationCode());

  await expect(page.getByText("Buscando tu transferencia.")).toBeVisible({ timeout: 30000 });
  await expectQrs(page, 0);
});

test("el mismo pago no se puede usar dos veces", async ({ page, browser }) => {
  const operation = operationCode();
  const other = await createUser();
  try {
    await loginUI(page, buyer);
    await reserve(page);
    payments = [transfer(24000, operation)];
    await verify(page, operation);
    await expect(page.getByText("Pago confirmado.")).toBeVisible({ timeout: 30000 });
    await expectQrs(page, 2);

    const second = await (await browser.newContext()).newPage();
    await loginUI(second, other);
    await reserve(second);
    await verify(second, operation); // el mismo comprobante, otro pedido
    await expect(second.getByText("No pudimos verificar el pago automáticamente.")).toBeVisible({ timeout: 30000 });
    await expectQrs(second, 0);
    await second.context().close();
  } finally {
    await deleteUser(other.id);
  }
});

// Bancos como Santander imprimen un número interno que la API no tiene: se confirma por importe solo si no hay dudas.
test.describe("comprobante con número interno del banco", () => {
  // Importe propio (2 × $ 11.110) para que ningún otro pedido de la base local pueda competir por el pago.
  let own: Awaited<ReturnType<typeof createTestEvent>>;
  test.beforeEach(async () => { own = await createTestEvent({ quota: 10, priceCents: 1_111_000 }); });
  test.afterEach(async () => { await dropTestEvent(own.eventId); });

  /** Un comprobante de ejemplo, dibujado y fotografiado, para que la lectura óptica de la app lo lea de verdad. */
  async function receiptImage(browser: Browser) {
    const today = new Intl.DateTimeFormat("es-AR", { timeZone: "America/Argentina/Cordoba", day: "2-digit", month: "2-digit", year: "numeric" }).format(new Date());
    const sheet = await browser.newPage({ viewport: { width: 900, height: 620 } });
    const row = (label: string, value: string) => `<p style="display:flex;justify-content:space-between;border-bottom:1px solid #ddd;padding:14px 0;margin:0"><span>${label}</span><b>${value}</b></p>`;
    await sheet.setContent(`<body style="font:28px Arial;background:#fff;color:#222;padding:40px;margin:0"><h1 style="font-size:36px">Comprobante de Transferencia</h1>${row("Importe debitado", "$ 22.220,00")}${row("Plazo de acreditación", "Inmediato")}${row("Fecha de ejecución", today)}${row("Nº comprobante", "80010706")}</body>`);
    const buffer = await sheet.screenshot();
    await sheet.close();
    return { name: "comprobante.png", mimeType: "image/png", buffer };
  }

  const saved = (page: Page) => page.getByRole("link", { name: "Ver el comprobante que subiste" });

  async function buyWithReceipt(page: Page, browser: Browser, operation = operationCode()) {
    await page.goto(`/comprar/${own.slug}`);
    await page.getByRole("button", { name: /Reservar y pagar/ }).click();
    await page.waitForURL(/\/cuenta\/pedidos\/[A-Z0-9]{8}$/, { timeout: 20000 });
    payments = [transfer(22220, operation)]; // entra el pago; por defecto su número no es el del comprobante
    await page.locator("#lectura").setInputFiles(await receiptImage(browser));
    await expect(page.getByLabel("Datos leídos del comprobante")).toContainText("80010706", { timeout: 60000 });
    await page.getByRole("button", { name: "Verificar mi pago" }).click();
  }

  test("si el número coincide, se confirma al momento y el archivo no se guarda", async ({ page, browser }) => {
    test.setTimeout(120_000);
    await loginUI(page, buyer);
    await buyWithReceipt(page, browser, "80010706");
    await expect(page.getByText("Pago confirmado.")).toBeVisible({ timeout: 30000 });
    await expect(saved(page)).toHaveCount(0);
  });

  test("un único pago posible: se confirma sola, salen los QR y el comprobante queda guardado", async ({ page, browser }) => {
    test.setTimeout(120_000);
    await loginUI(page, buyer);
    await buyWithReceipt(page, browser);
    await expect(page.getByText("Pago confirmado.")).toBeVisible({ timeout: 30000 });
    await expect(saved(page)).toBeVisible({ timeout: 30000 });
    await expectQrs(page, 2);
  });

  test("si otra reserva del mismo importe pudo hacer ese pago, no se confirma", async ({ page, browser }) => {
    test.setTimeout(120_000);
    const other = await createUser();
    try {
      await reserveAs(other, own.slug, 2); // otra persona con una reserva abierta por el mismo total
      await loginUI(page, buyer);
      await buyWithReceipt(page, browser);
      await expect(page.getByText("Buscando tu transferencia.")).toBeVisible({ timeout: 30000 });
      await expect(saved(page)).toBeVisible({ timeout: 30000 }); // no se confirmó: producción tiene el archivo
      await expectQrs(page, 0);
    } finally {
      await deleteUser(other.id);
    }
  });
});
