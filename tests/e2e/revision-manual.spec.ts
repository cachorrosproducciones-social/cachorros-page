import { randomUUID } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";
import { adminClient, clientAs, createTestEvent, createUser, deleteUser, dropTestEvent, PASSWORD, reserveAs, type TestUser } from "../helpers/local";
import { loginStaffUI, loginUI, openAccountMenu } from "./helpers";

/**
 * Revisión manual en el panel: cada forma en que una compra puede quedar sin verificar, sembrada en la base local (no
 * consulta Mercado Pago). El flujo que reintenta el comprador sí necesita un servidor con la verificación activada:
 * ver «Probar la verificación de transferencias» en la sección 2 de ESTADO-ACTUAL.md (MP_SIMULATOR=1).
 */
const PRICE = 1_200_000;
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64");

test.describe.configure({ mode: "serial" });

let event: Awaited<ReturnType<typeof createTestEvent>>;
let staff: TestUser;
const buyers: TestUser[] = [];
type Seeded = { id: string; code: string; buyer: TestUser };
const orders: Record<string, Seeded> = {};

const movement = (amountCents: number) => ({ id: `SIM-${randomUUID().slice(0, 12)}`, amountCents, settledAt: new Date().toISOString() });

async function seed(opts: { phone?: string; file?: boolean; state?: "buscando" | "sugerido" | "excepcion"; reason?: string; candidates?: ReturnType<typeof movement>[] } = {}): Promise<Seeded> {
  const admin = adminClient();
  const buyer = await createUser(opts.phone ? { phone: opts.phone } : {});
  buyers.push(buyer);
  const { id, code } = await reserveAs(buyer, event.slug, 1);
  const db = await clientAs(buyer);
  const sent = await db.rpc("submit_payment_check", { p_order_id: id, p_operation_ids: [randomUUID().replace(/-/g, "").slice(0, 22)], p_amount_cents: PRICE, p_source: "lectura" });
  if (sent.error) throw new Error(sent.error.message);
  if (opts.file) {
    const path = `${id}/${randomUUID()}.png`;
    const up = await admin.storage.from("comprobantes").upload(path, PNG, { contentType: "image/png" });
    if (up.error) throw new Error(up.error.message);
    const att = await db.rpc("attach_payment_proof", { p_order_id: id, p_storage_path: path, p_mime_type: "image/png", p_size_bytes: PNG.length });
    if (att.error) throw new Error(att.error.message);
  }
  const later = new Date(Date.now() + 3_600_000).toISOString(); // lejos del vencimiento: el panel aplica los plazos al cargar
  const { error } = await admin.from("payment_checks").update({ state: opts.state ?? "buscando", reason: opts.reason ?? null, candidates: (opts.candidates ?? []) as never, deadline_at: later, proof_deadline_at: opts.state === "excepcion" ? later : null }).eq("order_id", id);
  if (error) throw new Error(error.message);
  return { id, code, buyer };
}

test.beforeAll(async () => {
  event = await createTestEvent({ quota: 40, priceCents: PRICE });
  staff = await createUser({ role: "payments" });
  orders.buscando = await seed({ file: true, phone: "5493511234567" });
  orders.sugerido = await seed({ file: true, state: "sugerido", candidates: [movement(PRICE)] });
  orders.otroImporte = await seed({ file: true, state: "excepcion", reason: "importe_distinto", candidates: [movement(PRICE - 100_000)] });
  orders.varias = await seed({ file: true, state: "excepcion", reason: "varias_coincidencias", candidates: [movement(PRICE), movement(PRICE)] });
  orders.sinArchivo = await seed({ state: "excepcion", reason: "sin_coincidencia" });
  orders.observar = await seed({ file: true, state: "excepcion", reason: "sin_coincidencia" });
  orders.liberado = await seed({ state: "excepcion", reason: "sin_coincidencia" });
  await adminClient().from("payment_checks").update({ proof_deadline_at: new Date(Date.now() - 60_000).toISOString() }).eq("order_id", orders.liberado.id);
  orders.porImporte = await seed({ file: true });
  const paid = movement(PRICE);
  const auto = await adminClient().rpc("auto_confirm_order", { p_order_id: orders.porImporte.id, p_external_id: paid.id, p_amount_cents: PRICE, p_settled_at: paid.settledAt });
  if (auto.error) throw new Error(auto.error.message);
  await adminClient().from("payment_checks").update({ would_confirm: `importe:${paid.id}` }).eq("order_id", orders.porImporte.id);
});

test.afterAll(async () => {
  await dropTestEvent(event.eventId);
  await Promise.all([staff, ...buyers].map((u) => deleteUser(u.id)));
});

const panel = async (page: Page, extra = "") => { await page.goto(`/admin?evento=${event.eventId}${extra}`); await expect(page.getByRole("heading", { level: 1, name: "Pedidos" })).toBeVisible(); };
const row = (page: Page, o: Seeded) => page.locator(".list .row", { hasText: `#${o.code}` });
async function open(page: Page, o: Seeded) {
  await row(page, o).click();
  const dialog = page.getByRole("dialog", { name: `Pedido #${o.code}` });
  await expect(dialog).toBeVisible();
  return dialog;
}
/** Capturas para revisar el diseño a mano: SHOTS=<carpeta> npx playwright test revision-manual */
const shot = async (page: Page, name: string) => {
  if (!process.env.SHOTS) return;
  await page.waitForTimeout(700); // que termine el fundido de la ventana
  await page.screenshot({ path: `${process.env.SHOTS}/${name}.png` });
};

test("la lista distingue lo que se está buscando de lo que necesita una persona", async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await loginStaffUI(page, staff);
  await panel(page);
  await expect(row(page, orders.buscando!)).toContainText("Verificando");
  await expect(row(page, orders.sugerido!)).toContainText("Pago encontrado");
  for (const k of ["otroImporte", "varias", "sinArchivo", "observar"]) await expect(row(page, orders[k]!)).toContainText("Revisar a mano");
  await expect(row(page, orders.liberado!)).toContainText("Cupo liberado"); // sin archivo y sin cupo reservado: sigue a la vista
  await shot(page, "lista-1920");
  await page.setViewportSize({ width: 390, height: 844 });
  await shot(page, "lista-movil");
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
});

test("el filtro «Revisar a mano» deja solo lo que espera a una persona", async ({ page }) => {
  await loginStaffUI(page, staff);
  await panel(page, "&estado=revisar");
  await expect(page.locator(".list .row")).toHaveCount(4);
  for (const k of ["otroImporte", "varias", "sinArchivo", "observar"]) await expect(row(page, orders[k]!)).toContainText("Revisar a mano");
});

test("la ventana explica por qué y deja ver el comprobante", async ({ page }) => {
  await loginStaffUI(page, staff);
  await panel(page);
  let dialog = await open(page, orders.otroImporte!);
  await expect(dialog).toContainText("necesita revisión");
  await expect(dialog).toContainText("El número coincide con un pago de otro importe.");
  await expect(dialog).toContainText("No es el importe del pedido.");
  await expect(dialog.getByRole("button", { name: "Confirmar con este pago" })).toHaveCount(0);
  const proof = await page.request.get(`/api/admin/comprobante/${orders.otroImporte!.code}`, { maxRedirects: 0 });
  expect(proof.status()).toBe(302);
  await shot(page, "ventana-otro-importe");
  await page.keyboard.press("Escape");
  await panel(page);
  dialog = await open(page, orders.sinArchivo!);
  await expect(dialog).toContainText("Todavía no envió el archivo");
  await expect(dialog.getByRole("link", { name: /Ver comprobante/ })).toHaveCount(0);
  await panel(page);
  await expect((await open(page, orders.buscando!))).toContainText("La búsqueda automática sigue en curso.");
});

test("desde el pedido se abre el chat de WhatsApp; sin número, el correo", async ({ page }) => {
  await loginStaffUI(page, staff);
  await panel(page);
  let dialog = await open(page, orders.buscando!);
  await expect(dialog).toContainText("+54 9 3511234567");
  const chat = dialog.getByRole("link", { name: /Contactar por WhatsApp/ });
  await expect(chat).toHaveAttribute("href", new RegExp(`^https://wa\\.me/5493511234567\\?text=.*${orders.buscando!.code}`));
  await expect(chat).toHaveAttribute("target", "_blank");
  await shot(page, "ventana-whatsapp");
  await panel(page);
  dialog = await open(page, orders.sugerido!);
  await expect(dialog).toContainText("Sin celular cargado");
  await expect(dialog.getByRole("link", { name: /Contactar por correo/ })).toHaveAttribute("href", /^mailto:/);
});

test("el registro exige el celular y lo guarda listo para WhatsApp", async ({ page }) => {
  const email = `t-${randomUUID().slice(0, 8)}@example.test`;
  await page.goto("/registro");
  await page.getByLabel("Nombre y apellido").fill("Alta Con Celular");
  await page.getByLabel("Correo electrónico").fill(email);
  await page.getByLabel("Contraseña").fill(PASSWORD);
  await page.getByLabel(/Política de privacidad/).check();
  await page.getByLabel(/Condiciones de compra/).check();
  await page.getByRole("button", { name: "Crear cuenta" }).click();
  await expect(page.getByText("Revisá el número")).toBeVisible(); // vacío: no se crea
  await page.getByLabel("Celular / WhatsApp").fill("0351 15 123-4567");
  await page.getByRole("button", { name: "Crear cuenta" }).click();
  await expect(page.getByText(/Si ese correo todavía no tiene cuenta/)).toBeVisible();
  const admin = adminClient();
  const { data: users } = await admin.auth.admin.listUsers({ perPage: 1000 });
  const created = users.users.find((u) => u.email === email)!;
  const { data } = await admin.from("profiles").select("phone").eq("id", created.id).single();
  expect(data?.phone).toBe("5493511234567");
  await deleteUser(created.id);
});

test("quien no tenía número lo carga en «Mi cuenta»", async ({ page }) => {
  const buyer = orders.sugerido!.buyer;
  await loginUI(page, buyer);
  await page.goto("/cuenta");
  await openAccountMenu(page);
  await page.getByRole("button", { name: "Agregar celular" }).click();
  const field = page.getByLabel("Celular / WhatsApp");
  await field.fill("123");
  await page.getByRole("button", { name: "Guardar número" }).click();
  await expect(page.getByText("Revisá el número")).toBeVisible();
  await field.fill("03547 15 564055");
  await page.getByRole("button", { name: "Guardar número" }).click();
  await expect(page.getByText("Guardamos tu número.")).toBeVisible();
  const { data } = await adminClient().from("profiles").select("phone").eq("id", buyer.id).single();
  expect(data?.phone).toBe("5493547564055");
});

test("«Confirmar con este pago» emite la entrada y deja el dinero marcado como usado", async ({ page }) => {
  await loginStaffUI(page, staff);
  await panel(page);
  const dialog = await open(page, orders.varias!);
  await dialog.getByRole("button", { name: "Confirmar con este pago" }).first().scrollIntoViewIfNeeded();
  await shot(page, "ventana-candidatos");
  await dialog.getByRole("button", { name: "Confirmar con este pago" }).first().click();
  await expect(dialog).toHaveCount(0, { timeout: 20000 });
  const { data: tickets } = await adminClient().from("tickets").select("id").eq("order_id", orders.varias!.id);
  expect(tickets).toHaveLength(1);
  const { data: used } = await adminClient().from("payment_movements").select("external_id").eq("order_id", orders.varias!.id);
  expect(used).toHaveLength(1);
});

test("un pedido con el cupo liberado se puede resolver (rechazar)", async ({ page }) => {
  await loginStaffUI(page, staff);
  await panel(page);
  const dialog = await open(page, orders.liberado!);
  await expect(dialog).toContainText("No llegó el archivo y se liberó el cupo.");
  await shot(page, "ventana-liberado");
  await dialog.getByLabel("Rechazar").check();
  await dialog.getByRole("button", { name: "Rechazar pedido" }).click();
  await expect(dialog).toHaveCount(0, { timeout: 20000 });
  await expect(row(page, orders.liberado!)).toHaveCount(0);
});

test("los confirmados solo por importe quedan señalados para revisar", async ({ page }) => {
  await loginStaffUI(page, staff);
  await panel(page, "&seccion=confirmados");
  await expect(row(page, orders.porImporte!)).toContainText("Confirmado por importe");
  const dialog = await open(page, orders.porImporte!);
  await expect(dialog).toContainText("Se confirmó solo por el importe.");
  await expect(dialog.getByRole("link", { name: /Ver comprobante/ })).toBeVisible();
  await shot(page, "ventana-por-importe");
});

test("después de observar, el comprobante corregido queda guardado", async ({ page, browser }) => {
  test.skip(!process.env.MP_SIMULATOR, "El reintento del comprador requiere la verificación activada en el servidor.");
  test.setTimeout(120_000);
  const o = orders.observar!;
  await loginStaffUI(page, staff);
  await panel(page);
  const dialog = await open(page, o);
  await dialog.getByLabel("Observar · pedir corrección").check();
  await dialog.getByRole("button", { name: "Observar pedido" }).click();
  await expect(dialog).toHaveCount(0, { timeout: 20000 });
  await expect(row(page, o)).toContainText("Observado");

  const buyerPage = await (await browser.newContext()).newPage();
  await loginUI(buyerPage, o.buyer);
  await buyerPage.goto(`/cuenta/pedidos/${o.code}`);
  await buyerPage.locator("#lectura").setInputFiles({ name: "corregido.png", mimeType: "image/png", buffer: await buyerPage.screenshot() });
  await expect(buyerPage.getByLabel("Datos leídos del comprobante")).toBeVisible({ timeout: 60000 });
  await buyerPage.locator("#numero").fill(randomUUID().replace(/-/g, "").slice(0, 22));
  await buyerPage.getByRole("button", { name: "Verificar mi pago" }).click();
  await expect(buyerPage.getByText("Guardamos tu comprobante.")).toBeVisible({ timeout: 30000 });
  const { data: proofs } = await adminClient().from("payment_proofs").select("id").eq("order_id", o.id);
  expect(proofs).toHaveLength(2); // el original y el corregido
  await buyerPage.context().close();

  await panel(page);
  await expect(row(page, o)).toContainText("Verificando");
});
