import { expect, test, type Page } from "@playwright/test";
import { adminClient, confirmedOrder, createTestEvent, createUser, deleteUser, dropTestEvent, waitForMailBySubject, type TestUser } from "../helpers/local";
import { loginUI, loginStaffUI, openAccountMenu } from "./helpers";
import { ticketVisibilityCutoff } from "@/lib/format";

// T05/T06/T09 (interfaz): emisión de entradas, «Mis entradas» con QR, puerta, entrada anulada, cancelación y avisos.

const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==", "base64");
const SLUG = "noche-de-salsa-y-bachata";

async function upload(page: Page) {
  await page.locator("#comprobante").setInputFiles({ name: "ok.png", mimeType: "image/png", buffer: PNG });
  await page.getByRole("button", { name: /Enviar comprobante/ }).click();
}

test.describe("de la compra a la entrada con QR", () => {
  let buyer: TestUser;
  let pay: TestUser;
  test.beforeEach(async () => { [buyer, pay] = await Promise.all([createUser(), createUser({ role: "payments" })]); });
  test.afterEach(async () => { await Promise.all([deleteUser(buyer.id), deleteUser(pay.id)]); });

  test("comprobante → conciliación → «Mis entradas» con un QR por unidad y avisos por correo (sin QR en el correo)", async ({ page }) => {
    // Comprador reserva y sube el comprobante.
    await loginUI(page, buyer, `/comprar/${SLUG}`);
    await page.getByRole("button", { name: /Reservar y pagar/ }).click();
    await page.waitForURL(/\/cuenta\/pedidos\/[A-Z0-9]{8}$/, { timeout: 20000 });
    const code = page.url().split("/").pop()!;
    await upload(page);
    await expect(page.getByText("Comprobante recibido.").first()).toBeVisible({ timeout: 20000 });
    await expect(page.getByRole("img", { name: /Código QR/ })).toHaveCount(0); // todavía sin QR

    // Aviso de comprobante: encolado en la misma transacción y entregado al buzón local.
    const received = await waitForMailBySubject(buyer.email, `Recibimos tu comprobante · #${code}`);
    expect(received.text).toContain(`/cuenta/pedidos/${code}`);

    // Pagos confirma.
    await page.context().clearCookies();
    await loginStaffUI(page, pay, "/admin");
    await page.getByRole("button", { name: new RegExp(`#${code}`) }).click();
    await page.getByRole("button", { name: "Confirmar pedido" }).click();
    await expect(page.getByText(`Pedido #${code} confirmado`)).toBeVisible({ timeout: 15000 });

    // El comprador ve sus entradas: una por unidad, con QR.
    await page.context().clearCookies();
    await loginUI(page, buyer, "/cuenta/entradas");
    await expect(page.getByRole("img", { name: /Código QR de la entrada 1 de 2/ })).toBeVisible();
    await expect(page.getByRole("img", { name: /Código QR de la entrada 2 de 2/ })).toBeVisible();
    await expect(page.getByText("Lista para entrar")).toHaveCount(2);

    // El QR es un PNG real; el correo de confirmación avisa y enlaza, pero NO incluye el código ni el QR.
    const src = await page.getByRole("img", { name: /Código QR de la entrada 1/ }).getAttribute("src");
    expect(src).toMatch(/^data:image\/png;base64,/);
    const confirmed = await waitForMailBySubject(buyer.email, `Pago confirmado · #${code}`);
    expect(confirmed.text).toContain("/cuenta/entradas");
    const { data: tickets } = await adminClient().from("tickets").select("code").eq("holder_id", buyer.id);
    for (const t of tickets ?? []) { expect(confirmed.text).not.toContain(t.code); expect(confirmed.html).not.toContain(t.code); }
  });

  test("Mi cuenta muestra entradas propias hasta el segundo día posterior y permite cambiar la contraseña", async ({ page, isMobile }) => {
    const events: Awaited<ReturnType<typeof createTestEvent>>[] = [];
    const otherBuyer = await createUser();
    try {
      events.push(await createTestEvent({ quota: 2 }));
      events.push(await createTestEvent({ quota: 2 }));
      const [lastDay, expired] = events;
      await confirmedOrder(buyer, pay, { slug: lastDay!.slug, quantity: 1 });
      await confirmedOrder(buyer, pay, { slug: expired!.slug, quantity: 1 });
      await confirmedOrder(otherBuyer, pay, { slug: lastDay!.slug, quantity: 1 });

      const cutoff = ticketVisibilityCutoff();
      const before = new Date(Date.parse(cutoff) - 1000).toISOString();
      const db = adminClient();
      expect((await db.from("events").update({ starts_at: cutoff }).eq("id", lastDay!.eventId)).error).toBeNull();
      expect((await db.from("events").update({ starts_at: before }).eq("id", expired!.eventId)).error).toBeNull();

      await page.goto("/");
      await expect(page.locator(".site-mobile-actions").getByRole("link", { name: "Mi cuenta" })).toHaveCount(0);
      if (isMobile) {
        await page.evaluate(() => window.scrollTo({ top: 80, behavior: "instant" }));
        await page.getByRole("button", { name: "Abrir menú" }).click();
      }
      const nav = isMobile ? page.getByRole("dialog", { name: "Menú" }) : page.getByRole("navigation", { name: "Principal" });
      await nav.getByRole("link", { name: "Mi cuenta", exact: true }).click();
      await expect(page).toHaveURL(/\/ingresar\?next=%2Fcuenta/);

      await loginUI(page, buyer, "/cuenta/entradas");
      await expect(page).toHaveURL(/\/cuenta(?:#entradas)?$/);
      await expect(page.getByRole("heading", { name: "Mi cuenta", level: 1 })).toBeVisible();
      await expect(page.getByRole("heading", { name: "Mis pedidos" })).toHaveCount(0);
      await expect(page.getByRole("heading", { name: "Evento de prueba " + lastDay!.slug })).toBeVisible();
      await expect(page.getByRole("heading", { name: "Evento de prueba " + expired!.slug })).toHaveCount(0);
      await expect(page.getByRole("img", { name: /Código QR/ })).toHaveCount(1);

      expect((await db.from("events").update({ starts_at: before }).eq("id", lastDay!.eventId)).error).toBeNull();
      await page.reload();
      await expect(page.getByText(/No tenés entradas para próximas fechas/)).toBeVisible();
      await expect(page.getByRole("img", { name: /Código QR/ })).toHaveCount(0);
      await openAccountMenu(page);
      await page.getByRole("button", { name: "Cambiar contraseña" }).click();
      await expect(page.getByLabel("Contraseña nueva")).toBeVisible();
      await page.getByLabel("Contraseña nueva").fill(buyer.password + "-actualizada");
      await page.getByLabel("Repetí la contraseña").fill(buyer.password + "-actualizada");
      await page.getByRole("button", { name: "Guardar contraseña" }).click();
      await expect(page.getByRole("status")).toContainText("Cambiaste tu contraseña.");
    } finally {
      for (const event of events) await dropTestEvent(event.eventId);
      await deleteUser(otherBuyer.id);
    }
  });

  test("cancelar la propia reserva la libera; un pedido ya enviado no se cancela", async ({ page }) => {
    await loginUI(page, buyer, `/comprar/${SLUG}`);
    await page.getByRole("button", { name: /Reservar y pagar/ }).click();
    await page.waitForURL(/\/cuenta\/pedidos\/[A-Z0-9]{8}$/, { timeout: 20000 });
    await page.getByRole("button", { name: "Cancelar este pedido" }).click();
    await page.getByRole("button", { name: "Sí, cancelar" }).click();
    await expect(page.getByText("Cancelado").first()).toBeVisible({ timeout: 15000 });
    await expect(page.getByRole("button", { name: "Cancelar este pedido" })).toHaveCount(0);
  });
});

test.describe("puerta", () => {
  let buyer: TestUser;
  let pay: TestUser;
  let door: TestUser;
  test.beforeEach(async () => { [buyer, pay, door] = await Promise.all([createUser(), createUser({ role: "payments" }), createUser({ role: "door", eventSlug: SLUG })]); });
  test.afterEach(async () => { await Promise.all([deleteUser(buyer.id), deleteUser(pay.id), deleteUser(door.id)]); });

  async function scan(page: Page, code: string) {
    await page.getByLabel(/ingresá el código a mano/i).fill(code);
    await page.getByRole("button", { name: "Validar código" }).click();
  }

  test("QR real: válido → ya usado (con la hora del primer ingreso) → inválido; el contador sube", async ({ page }) => {
    const order = await confirmedOrder(buyer, pay, { quantity: 2 });
    await loginStaffUI(page, door, `/puerta/${SLUG}`);
    await expect(page.getByRole("heading", { name: /Puerta/ })).toBeVisible();

    await scan(page, order.tickets[0]!.code);
    await expect(page.getByRole("heading", { name: "Entrada válida" })).toBeFocused({ timeout: 15000 });
    await expect(page.getByText("1 de 2 del pedido")).toBeVisible();
    await page.getByRole("button", { name: "Siguiente" }).click();

    await scan(page, order.tickets[0]!.code);
    await expect(page.getByRole("heading", { name: "QR ya usado" })).toBeFocused({ timeout: 15000 });
    await expect(page.getByText("Ingresó", { exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Entendido" }).click();

    await scan(page, "T" + "0".repeat(32));
    await expect(page.getByRole("heading", { name: "QR no válido" })).toBeFocused({ timeout: 15000 });
    await page.getByRole("button", { name: "Entendido" }).click();

    await expect(page.getByText(/Ingresaron/)).toContainText("1");
    const { data } = await adminClient().from("scans").select("result").eq("ticket_id", order.tickets[0]!.id);
    expect((data ?? []).filter((s) => s.result === "aceptado")).toHaveLength(1); // un solo ingreso aceptado
  });

  test("sin conexión no se simula ninguna admisión", async ({ page, context }) => {
    const order = await confirmedOrder(buyer, pay, { quantity: 1 });
    await loginStaffUI(page, door, `/puerta/${SLUG}`);
    await expect(page.getByText("En línea")).toBeVisible();
    await context.setOffline(true);
    await expect(page.getByText("Sin conexión").first()).toBeVisible();
    await scan(page, order.tickets[0]!.code);
    await expect(page.getByRole("heading", { name: "Sin conexión" })).toBeVisible();
    await expect(page.getByText(/No se registró ningún ingreso/)).toBeVisible();
    await context.setOffline(false);
    const { data } = await adminClient().from("scans").select("id").eq("ticket_id", order.tickets[0]!.id);
    expect(data ?? []).toHaveLength(0); // la base no registró nada
  });

  test("un ticket anulado por la administración se ve «Anulada» en «Mis entradas» y la puerta lo rechaza (no hay devoluciones en pantalla)", async ({ page }) => {
    const order = await confirmedOrder(buyer, pay, { quantity: 1 });
    await loginStaffUI(page, pay, `/admin?seccion=confirmados&q=${order.code}`);
    const fila = page.getByRole("listitem").filter({ hasText: `#${order.code}` });
    await expect(fila).toBeVisible();
    await expect(page.getByRole("button", { name: /Devolver|devolución/i })).toHaveCount(0); // la pantalla no ofrece devoluciones
    await adminClient().from("tickets").update({ status: "anulado", voided_at: new Date().toISOString(), void_reason: "Prueba" }).eq("id", order.tickets[0]!.id);

    await page.context().clearCookies();
    await loginUI(page, buyer, "/cuenta/entradas");
    await expect(page.getByText("Anulada")).toBeVisible();
    await expect(page.getByRole("img", { name: /Código QR/ })).toHaveCount(0);

    await page.context().clearCookies();
    await loginStaffUI(page, door, `/puerta/${SLUG}`);
    await scan(page, order.tickets[0]!.code);
    await expect(page.getByRole("heading", { name: "Entrada anulada" })).toBeFocused({ timeout: 15000 });
  });
  test("cámara: sin permiso o sin soporte se cae a la entrada manual con un mensaje claro", async ({ page }) => {
    await loginStaffUI(page, door, `/puerta/${SLUG}`);
    await page.getByRole("button", { name: /Activar cámara/ }).click();
    await expect(page.getByText(/No pudimos usar la cámara|no lee QR con la cámara/)).toBeVisible({ timeout: 10000 });
    await expect(page.getByLabel(/ingresá el código a mano/i)).toBeVisible();
  });

  test("un comprador no accede a la puerta: su sesión del sitio no vale ahí", async ({ page }) => {
    await loginUI(page, buyer);
    await page.goto(`/puerta/${SLUG}`);
    await expect(page.getByRole("heading", { level: 1, name: "Ingreso del personal" })).toBeVisible();
    await expect(page.locator("video, .scan")).toHaveCount(0);
  });
});

test.describe("avisos y bandeja de correo", () => {
  let pay: TestUser;
  test.beforeAll(async () => { pay = await createUser({ role: "payments" }); });
  test.afterAll(async () => { await deleteUser(pay.id); });

  test("el procesador de correo exige el token del programador", async ({ request }) => {
    expect((await request.post("/api/jobs/emails")).status()).toBe(401);
    expect((await request.post("/api/jobs/emails", { headers: { Authorization: "Bearer incorrecto" } })).status()).toBe(401);
  });

  test("la sección «Correos» ya no existe en el panel (los avisos siguen saliendo)", async ({ page }) => {
    await loginStaffUI(page, pay);
    expect((await page.goto("/admin/correos"))?.status()).toBe(404);
  });
});
