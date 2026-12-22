import { expect, test, type Page } from "@playwright/test";
import { adminClient, confirmedOrder, createTestEvent, createUser, deleteUser, dropTestEvent, countMailsBySubject, waitForMailBySubject, type TestUser } from "../helpers/local";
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

  test("comprobante → conciliación → «Mis entradas» con un QR por unidad y un solo aviso por correo (sin QR en el correo)", async ({ page }) => {
    // Comprador reserva y sube el comprobante.
    await loginUI(page, buyer, `/comprar/${SLUG}`);
    await page.getByRole("button", { name: /Reservar y pagar/ }).click();
    await page.waitForURL(/\/cuenta\/pedidos\/[A-Z0-9]{8}$/, { timeout: 20000 });
    const code = page.url().split("/").pop()!;
    await upload(page);
    await expect(page.getByText("Comprobante recibido.").first()).toBeVisible({ timeout: 20000 });
    await expect(page.getByRole("img", { name: /Código QR/ })).toHaveCount(0); // todavía sin QR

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

    // Un solo correo para el comprador: subir el comprobante no manda aviso; solo llegó el de «entradas listas».
    expect(await countMailsBySubject(buyer.email, `Recibimos tu comprobante · #${code}`)).toBe(0);
    expect(await countMailsBySubject(buyer.email, `· #${code}`)).toBe(1);
  });

  test("varias entradas: un QR por unidad, cada uno con su botón de compartir (menú del teléfono o descarga)", async ({ page }) => {
    const ev = await createTestEvent({ quota: 3 });
    try {
      await confirmedOrder(buyer, pay, { slug: ev.slug, quantity: 3 });
      // Navegador con menú de compartir: se simula para ver qué recibe (un PNG de ESTA entrada).
      await page.addInitScript(() => {
        const w = window as unknown as { __shared: { name: string; type: string; size: number; text: string }[] };
        w.__shared = [];
        navigator.canShare = () => true;
        navigator.share = async (d: ShareData) => { const f = d.files![0]!; w.__shared.push({ name: f.name, type: f.type, size: f.size, text: d.text ?? "" }); };
      });
      await loginUI(page, buyer, "/cuenta");
      await expect(page.getByRole("img", { name: /Código QR de la entrada \d de 3/ })).toHaveCount(3);
      const buttons = page.getByRole("button", { name: /Compartir la entrada \d de 3/ });
      await expect(buttons).toHaveCount(3);

      await page.getByRole("button", { name: "Compartir la entrada 2 de 3" }).click();
      await expect.poll(() => page.evaluate(() => (window as unknown as { __shared: unknown[] }).__shared.length)).toBe(1);
      const shared = await page.evaluate(() => (window as unknown as { __shared: { name: string; type: string; size: number; text: string }[] }).__shared[0]!);
      expect(shared.name).toBe("entrada-2-de-3.png");
      expect(shared.type).toBe("image/png");
      expect(shared.size).toBeGreaterThan(5000);
      expect(shared.text).toContain("Entrada 2 de 3");
      expect(shared.text).toContain("un solo ingreso");
    } finally {
      await dropTestEvent(ev.eventId);
    }
  });

  test("sin menú de compartir (computadora): descarga la imagen de la entrada", async ({ page }) => {
    const ev = await createTestEvent({ quota: 2 });
    try {
      await confirmedOrder(buyer, pay, { slug: ev.slug, quantity: 2 });
      await page.addInitScript(() => { (navigator as unknown as { canShare?: unknown }).canShare = undefined; });
      await loginUI(page, buyer, "/cuenta");
      const download = page.waitForEvent("download");
      await page.getByRole("button", { name: "Compartir la entrada 1 de 2" }).click();
      expect((await download).suggestedFilename()).toBe("entrada-1-de-2.png");
      await expect(page.getByText(/Guardamos la imagen de esta entrada/)).toBeVisible();
    } finally {
      await dropTestEvent(ev.eventId);
    }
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
  let ev: Awaited<ReturnType<typeof createTestEvent>>;
  let code: string;
  test.beforeEach(async () => {
    [buyer, pay, door] = await Promise.all([createUser({ name: "Ana Puertas" }), createUser({ role: "payments" }), createUser({ role: "door" })]);
    ev = await createTestEvent({ quota: 10 });
    await adminClient().from("events").update({ starts_at: new Date(Date.now() + 3600_000).toISOString() }).eq("id", ev.eventId);
    code = (await adminClient().from("events").select("code").eq("id", ev.eventId).single()).data!.code;
  });
  test.afterEach(async () => {
    await dropTestEvent(ev.eventId);
    await Promise.all([deleteUser(buyer.id), deleteUser(pay.id), deleteUser(door.id)]);
  });

  const scannerUrl = () => `/puerta/escanear?evento=${code}`;
  async function scan(page: Page, ticketCode: string) {
    const field = page.getByLabel("Código de la entrada");
    if (!(await field.isVisible())) await page.getByRole("button", { name: "Escribir código a mano" }).click();
    await field.fill(ticketCode);
    await page.getByRole("button", { name: "Validar", exact: true }).click();
  }
  const verdict = (page: Page, name: string) => page.getByRole("heading", { level: 1, name });

  test("QR real: puede pasar (verde) → entrada ya usada (rojo, con la hora) → inválido; el contador sube", async ({ page }) => {
    const order = await confirmedOrder(buyer, pay, { slug: ev.slug, quantity: 2 });
    await loginStaffUI(page, door, scannerUrl());
    await expect(page.getByRole("region", { name: "Escáner de entradas" })).toBeVisible();

    await scan(page, order.tickets[0]!.code);
    await expect(verdict(page, "Puede pasar")).toBeFocused({ timeout: 15000 });
    await expect(page.locator(".scanfs__verdict--go")).toBeVisible();
    await expect(page.getByText(/Entrada 1 de 2 del pedido/)).toBeVisible();
    await expect(verdict(page, "Puede pasar")).toBeHidden({ timeout: 6000 }); // el verde se cierra solo

    await scan(page, order.tickets[0]!.code);
    await expect(verdict(page, "Entrada ya usada")).toBeFocused({ timeout: 15000 });
    await expect(page.locator(".scanfs__verdict--stop")).toBeVisible();
    await expect(page.getByText(/Ya ingresó a las \d{2}:\d{2}/)).toBeVisible();
    await page.getByRole("button", { name: "Siguiente" }).click();

    await scan(page, "T" + "0".repeat(32));
    await expect(verdict(page, "No puede pasar")).toBeFocused({ timeout: 15000 });
    await expect(page.getByText(/QR no válido/)).toBeVisible();
    await page.getByRole("button", { name: "Siguiente" }).click();

    await expect(page.getByRole("status", { name: "Ingresaron 1 de 2" })).toBeVisible();
    const { data } = await adminClient().from("scans").select("result").eq("ticket_id", order.tickets[0]!.id);
    expect((data ?? []).filter((s) => s.result === "aceptado")).toHaveLength(1); // un solo ingreso aceptado
  });

  test("QR de otro evento: pantalla naranja «Otro evento», no registra nada y la entrada sigue sirviendo en su evento", async ({ page }) => {
    const other = await createTestEvent({ quota: 2 });
    try {
      await adminClient().from("events").update({ starts_at: new Date(Date.now() + 3600_000).toISOString() }).eq("id", other.eventId);
      const otherCode = (await adminClient().from("events").select("code").eq("id", other.eventId).single()).data!.code;
      const foreign = await confirmedOrder(buyer, pay, { slug: other.slug, quantity: 1 });
      await loginStaffUI(page, door, scannerUrl());

      await scan(page, foreign.tickets[0]!.code);
      await expect(verdict(page, "Otro evento")).toBeFocused({ timeout: 15000 });
      await expect(page.locator(".scanfs__verdict--warn")).toBeVisible();
      await expect(page.getByText(/no corresponde a este evento/)).toBeVisible();
      await page.getByRole("button", { name: "Siguiente" }).click();
      await expect(page.getByRole("status", { name: "Ingresaron 0 de 0" })).toBeVisible();

      const { data } = await adminClient().from("scans").select("result").eq("ticket_id", foreign.tickets[0]!.id).eq("result", "aceptado");
      expect(data ?? []).toHaveLength(0); // no ingresó acá
      const { data: t } = await adminClient().from("tickets").select("status").eq("id", foreign.tickets[0]!.id).single();
      expect(t!.status).toBe("activo"); // y no quedó inhabilitada

      await page.goto(`/puerta/escanear?evento=${otherCode}`); // en su propio evento entra con normalidad
      await scan(page, foreign.tickets[0]!.code);
      await expect(verdict(page, "Puede pasar")).toBeVisible({ timeout: 15000 });
    } finally {
      await dropTestEvent(other.eventId);
    }
  });

  test("flujo completo: elijo el evento en el selector, abro el escáner y un QR del otro evento sale naranja (y el de este, verde)", async ({ page }) => {
    const other = await createTestEvent({ quota: 2 });
    try {
      await adminClient().from("events").update({ starts_at: new Date(Date.now() + 2 * 3600_000).toISOString() }).eq("id", other.eventId);
      const otherCode = (await adminClient().from("events").select("code").eq("id", other.eventId).single()).data!.code;
      const mine = await confirmedOrder(buyer, pay, { slug: ev.slug, quantity: 1 });
      const foreign = await confirmedOrder(buyer, pay, { slug: other.slug, quantity: 1 });
      await loginStaffUI(page, door, `/puerta?evento=${otherCode}`);
      await page.getByLabel("Evento", { exact: true }).selectOption(code); // elijo el evento de la prueba (no el otro)
      await expect(page).toHaveURL(new RegExp(`evento=${code}`));
      await page.getByRole("link", { name: /Escanear entradas/ }).click();
      await expect(page).toHaveURL(new RegExp(`/puerta/escanear\\?evento=${code}`));

      await scan(page, foreign.tickets[0]!.code); // QR del otro evento
      await expect(verdict(page, "Otro evento")).toBeFocused({ timeout: 15000 });
      await expect(page.locator(".scanfs__verdict--warn")).toBeVisible();
      await expect(page.locator(".scanfs__verdict--go")).toHaveCount(0);
      await page.getByRole("button", { name: "Siguiente" }).click();

      await scan(page, mine.tickets[0]!.code); // QR de este evento
      await expect(verdict(page, "Puede pasar")).toBeVisible({ timeout: 15000 });
      const { data } = await adminClient().from("scans").select("result").eq("ticket_id", foreign.tickets[0]!.id).eq("result", "aceptado");
      expect(data ?? []).toHaveLength(0);
    } finally {
      await dropTestEvent(other.eventId);
    }
  });

  test("margen de la puerta: un evento que empezó hace 30 h todavía se escanea; a las 49 h desaparece del selector y no valida", async ({ page }) => {
    const order = await confirmedOrder(buyer, pay, { slug: ev.slug, quantity: 1 });
    await adminClient().from("events").update({ starts_at: new Date(Date.now() - 30 * 3600_000).toISOString() }).eq("id", ev.eventId);
    await loginStaffUI(page, door, scannerUrl());
    await scan(page, order.tickets[0]!.code);
    await expect(verdict(page, "Puede pasar")).toBeVisible({ timeout: 15000 }); // las 3 a. m. del día siguiente siguen valiendo

    await adminClient().from("events").update({ starts_at: new Date(Date.now() - 49 * 3600_000).toISOString() }).eq("id", ev.eventId);
    await page.goto("/puerta");
    await expect(page.getByLabel("Evento", { exact: true }).locator(`option[value="${code}"]`)).toHaveCount(0); // ya no se puede elegir
    await page.goto(scannerUrl());
    await expect(page.getByRole("region", { name: "Escáner de entradas" })).toHaveCount(0); // y su escáner ya no abre (404)
  });

  test("sin conexión no se simula ninguna admisión", async ({ page, context }) => {
    const order = await confirmedOrder(buyer, pay, { slug: ev.slug, quantity: 1 });
    await loginStaffUI(page, door, scannerUrl());
    await expect(page.getByText("En línea")).toBeVisible().catch(() => {});
    await context.setOffline(true);
    await scan(page, order.tickets[0]!.code);
    await expect(verdict(page, "Sin conexión")).toBeVisible();
    await expect(page.getByText(/No se registró ningún ingreso/)).toBeVisible();
    await context.setOffline(false);
    const { data } = await adminClient().from("scans").select("id").eq("ticket_id", order.tickets[0]!.id);
    expect(data ?? []).toHaveLength(0); // la base no registró nada
  });

  test("un ticket anulado por la administración se ve «Anulada» en «Mis entradas» y la puerta lo rechaza (no hay devoluciones en pantalla)", async ({ page }) => {
    const order = await confirmedOrder(buyer, pay, { slug: ev.slug, quantity: 1 });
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
    await loginStaffUI(page, door, scannerUrl());
    await scan(page, order.tickets[0]!.code);
    await expect(verdict(page, "No puede pasar")).toBeFocused({ timeout: 15000 });
    await expect(page.getByText(/anulada/i)).toBeVisible();
  });

  test("cámara: sin permiso o sin soporte se cae a la entrada manual con un mensaje claro", async ({ page }) => {
    await loginStaffUI(page, door, scannerUrl());
    const activate = page.getByRole("button", { name: /Activar cámara/ });
    if (await activate.isVisible().catch(() => false)) await activate.click();
    await expect(page.getByText(/No pudimos usar la cámara|no lee QR con la cámara/)).toBeVisible({ timeout: 10000 });
    await page.getByRole("button", { name: "Escribir código a mano" }).click();
    await expect(page.getByLabel("Código de la entrada")).toBeVisible();
  });

  test("lista de entradas: nombres y estado, búsqueda y filtros, sin correo ni teléfono; el que ingresó figura con la hora", async ({ page }) => {
    const order = await confirmedOrder(buyer, pay, { slug: ev.slug, quantity: 2 });
    await loginStaffUI(page, door, scannerUrl());
    await scan(page, order.tickets[0]!.code);
    await expect(verdict(page, "Puede pasar")).toBeVisible({ timeout: 15000 });
    await expect(verdict(page, "Puede pasar")).toBeHidden({ timeout: 6000 });

    await page.goto(`/puerta/lista?evento=${code}`);
    await expect(page.getByRole("heading", { level: 1, name: "Lista de entradas" })).toBeVisible();
    const rows = page.locator(".att__row");
    await expect(rows).toHaveCount(2);
    await expect(rows.first()).toContainText("Ana Puertas");
    await expect(page.getByText(/Entrada 1 de 2/)).toBeVisible();
    await expect(page.getByText(/Ingresó \d{2}:\d{2}/)).toBeVisible();
    await expect(page.getByText("Falta", { exact: true })).toBeVisible();
    const body = await page.locator("body").innerText();
    expect(body).not.toContain(buyer.email); // la puerta no ve correos ni teléfonos

    await page.getByRole("link", { name: "Faltan" }).click();
    await expect(rows).toHaveCount(1);
    await page.getByRole("link", { name: "Ingresaron" }).click();
    await expect(rows).toHaveCount(1);
    await page.getByRole("link", { name: "Todas" }).click();
    await expect(page.getByRole("link", { name: "Todas" })).toHaveAttribute("aria-current", "page");
    await page.getByLabel(/Buscar/).fill("zzz-no-existe");
    await page.getByLabel(/Buscar/).press("Enter");
    await expect(page.getByText(/No hay entradas con ese filtro/)).toBeVisible();
    await page.getByRole("link", { name: "Borrar la búsqueda" }).click();
    await expect(page.getByLabel(/Buscar/)).toHaveValue("");
    await page.getByLabel(/Buscar/).fill(order.code);
    await page.getByLabel(/Buscar/).press("Enter");
    await expect(rows).toHaveCount(2);
  });

  test("la cuenta de puerta solo ve /puerta: ni el panel ni «Mi cuenta», ni entra por el ingreso de compradores", async ({ page }) => {
    await loginStaffUI(page, door, "/puerta");
    await expect(page.getByRole("link", { name: /Lista de entradas/ })).toBeVisible();
    await expect(page.getByRole("link", { name: /Escanear entradas/ })).toBeVisible();
    await page.goto("/admin");
    await expect(page).toHaveURL(/\/puerta$|\/admin\/ingresar/);
    await page.goto("/cuenta/entradas");
    await expect(page).not.toHaveURL(/\/cuenta\/entradas$/);
    await page.context().clearCookies();
    await page.goto("/ingresar");
    await page.getByLabel("Correo electrónico").fill(door.email);
    await page.getByLabel("Contraseña").fill(door.password);
    await page.getByRole("button", { name: /Ingresar/ }).click();
    await expect(page.getByText("Esta cuenta es del personal y no ingresa por acá.")).toBeVisible();
  });

  test("un comprador no accede a la puerta: su sesión del sitio no vale ahí", async ({ page }) => {
    await loginUI(page, buyer);
    await page.goto("/puerta");
    await expect(page.getByRole("heading", { level: 1, name: "Ingreso del personal" })).toBeVisible();
    await page.goto(scannerUrl());
    await expect(page.locator("video, .scanfs")).toHaveCount(0);
    await page.goto(`/puerta/lista?evento=${code}`);
    await expect(page.locator(".att")).toHaveCount(0);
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
