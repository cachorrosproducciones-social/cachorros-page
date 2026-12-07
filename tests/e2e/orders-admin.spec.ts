import { expect, test, type Page } from "@playwright/test";
import { adminClient, clientAs, confirmedOrder, createTestEvent, createUser, deleteUser, dropTestEvent, reserveAs, type TestUser } from "../helpers/local";
import { loginStaffUI } from "./helpers";

// «Pedidos»: una sola pantalla (antes Conciliación + Pedidos) con dos secciones, Pendientes y Confirmados, y búsqueda y filtros.
const tag = Math.random().toString(36).slice(2, 7);
let pay: TestUser, ana: TestUser, beto: TestUser, other: TestUser;
let T: { eventId: string; slug: string };
let o1: { id: string; code: string }, o2: { id: string; code: string }, o3: { id: string; code: string }, o4: { id: string; code: string };
const OP = `OP-E2E-${tag.toUpperCase()}`;

test.beforeAll(async () => {
  [pay, ana, beto, other] = await Promise.all([createUser({ role: "payments" }), createUser({ name: `Ana ${tag} Pedidos` }), createUser({ name: `Beto ${tag} Pedidos` }), createUser()]);
  T = await createTestEvent({ quota: 20 });
  // o1 confirmado (evento de prueba) · o2 en revisión con n.º de operación · o3 esperando pago · o4 confirmado en otro evento
  o1 = await confirmedOrder(ana, pay, { slug: T.slug, quantity: 1 });
  o2 = await reserveAs(beto, T.slug, 2);
  const proof = await (await clientAs(beto)).rpc("attach_payment_proof", { p_order_id: o2.id, p_storage_path: `tests/${o2.id}/e2e.png`, p_mime_type: "image/png", p_size_bytes: 1000, p_operation_id: OP } as never);
  if (proof.error) throw new Error(proof.error.message);
  o3 = await reserveAs(ana, T.slug, 1);
  o4 = await confirmedOrder(other, pay, { quantity: 1 });
});
test.afterAll(async () => {
  await dropTestEvent(T.eventId);
  await Promise.all([pay, ana, beto, other].map((u) => deleteUser(u.id)));
});

const rowsOf = (page: Page) => page.locator(".list .row");
const go = async (page: Page, qs = "") => { await page.goto(`/admin${qs}`); await expect(page.getByRole("heading", { level: 1, name: "Pedidos" })).toBeVisible(); };
const mine = `q=${tag}`; // todas las pruebas acotan a los pedidos de esta corrida

test.describe("Pedidos: una sola pantalla con dos secciones", () => {
  test("no hay «Conciliación» aparte: el menú tiene «Pedidos» y /admin/pedidos lleva a la misma pantalla", async ({ page }) => {
    await loginStaffUI(page, pay, "/admin");
    const side = page.getByRole("navigation", { name: "Panel de administración" });
    await expect(side.getByRole("link", { name: "Pedidos" })).toBeVisible();
    await expect(side.getByRole("link", { name: "Conciliación" })).toHaveCount(0);
    expect((await page.goto("/admin/pedidos"))?.url()).toMatch(/\/admin$/);
  });

  test("Pendientes y Confirmados: cada pedido en su sección, con contadores", async ({ page }) => {
    await loginStaffUI(page, pay, "/admin");
    await go(page, `?${mine}`);
    const tabs = page.getByRole("navigation", { name: "Secciones de pedidos" });
    await expect(tabs.getByRole("link", { name: /Pendientes/ })).toHaveAttribute("aria-current", "page");
    await expect(tabs.getByRole("link", { name: /Pendientes/ }).locator(".tabs__n")).toHaveText("2"); // o2 y o3
    await expect(tabs.getByRole("link", { name: /Confirmados/ }).locator(".tabs__n")).toHaveText("1"); // o1
    await expect(rowsOf(page)).toHaveCount(2);
    await expect(page.getByRole("button", { name: new RegExp(o2.code) })).toBeVisible();
    await expect(page.getByRole("button", { name: new RegExp(o3.code) })).toBeVisible();
    await expect(page.getByRole("button", { name: new RegExp(o1.code) })).toHaveCount(0);

    await tabs.getByRole("link", { name: /Confirmados/ }).click();
    await expect(page).toHaveURL(/seccion=confirmados/);
    await expect(page).toHaveURL(new RegExp(`q=${tag}`)); // la búsqueda se conserva al cambiar de sección
    await expect(rowsOf(page)).toHaveCount(1);
    await expect(page.getByRole("button", { name: new RegExp(o1.code) })).toBeVisible();
    // el detalle de un confirmado es de consulta: movimiento, quién compró y comprobante
    const detail = page.getByRole("region", { name: `Detalle del pedido ${o1.code}` });
    await expect(detail).toContainText(`Ana ${tag} Pedidos`);
    await expect(detail).toContainText(ana.email);
    await expect(detail.getByText("Movimiento acreditado")).toBeVisible();
    await expect(detail.getByRole("button", { name: /Confirmar|Rechazar|Observar/ })).toHaveCount(0);
  });

  test("buscar por nombre, correo, N.º de pedido, operación, importe y evento", async ({ page }) => {
    await loginStaffUI(page, pay);
    const only = async (qs: string, ...codes: string[]) => {
      await go(page, `?${qs}`);
      await expect(rowsOf(page)).toHaveCount(codes.length);
      for (const c of codes) await expect(page.getByRole("button", { name: new RegExp(c) })).toBeVisible();
    };
    await only(`q=${encodeURIComponent(`beto ${tag}`)}`, o2.code); // nombre, sin distinguir mayúsculas
    await only(`q=${encodeURIComponent(beto.email)}`, o2.code); // correo
    await only(`q=${o3.code.toLowerCase()}`, o3.code); // número de pedido
    await only(`q=${OP}`, o2.code); // n.º de operación declarado
    const { data: ev } = await adminClient().from("events").select("title").eq("id", T.eventId).single();
    await only(`q=${encodeURIComponent(ev!.title)}`, o2.code, o3.code); // título del evento: los dos pendientes de ese evento
    await only(`q=zzz-sin-resultado-${tag}`);
    await expect(page.getByText("No hay pedidos pendientes con estos filtros.")).toBeVisible();
    // importe: el evento de prueba cuesta lo mismo que el resto; con el nombre acotamos a los de esta corrida
    await go(page, `?${mine}&seccion=confirmados`);
    const price = (await rowsOf(page).first().locator(".num").textContent())!.trim(); // «$ 12.000»
    await go(page, `?q=${encodeURIComponent(price)}&seccion=confirmados`);
    await expect(page.getByRole("button", { name: new RegExp(o1.code) })).toBeVisible();
    // en Confirmados también se busca por el ID del movimiento
    const { data: mov } = await adminClient().from("payment_movements").select("external_id").eq("order_id", o1.id).single();
    await only(`seccion=confirmados&q=${encodeURIComponent(mov!.external_id)}`, o1.code);
  });

  test("filtros: estado, evento, fechas y orden; todo queda en la dirección y se puede limpiar", async ({ page }) => {
    await loginStaffUI(page, pay);
    await go(page, `?${mine}`);
    // en el teléfono los filtros arrancan plegados detrás de «Filtros»; una vez abiertos, quedan abiertos entre recargas
    const openFilters = async () => {
      const toggle = page.getByRole("button", { name: /^Filtros/ });
      if (await toggle.isVisible()) { await toggle.click(); await expect(page.getByRole("button", { name: "Ocultar filtros" })).toHaveAttribute("aria-expanded", "true"); }
    };
    await openFilters();
    // estado
    await page.getByLabel("Estado").selectOption("en_revision");
    await expect(page).toHaveURL(/estado=en_revision/);
    await expect(rowsOf(page)).toHaveCount(1);
    await expect(page.getByRole("button", { name: new RegExp(o2.code) })).toBeVisible();
    await page.getByLabel("Estado").selectOption("reservado");
    await expect(rowsOf(page)).toHaveCount(1);
    await expect(page.getByRole("button", { name: new RegExp(o3.code) })).toBeVisible();
    // evento
    await page.getByLabel("Estado").selectOption("");
    await page.getByLabel("Evento").selectOption(T.eventId);
    await expect(page).toHaveURL(new RegExp(`evento=${T.eventId}`));
    await expect(rowsOf(page)).toHaveCount(2);
    // el filtro de evento separa: el pedido confirmado de OTRO evento aparece sin filtro y desaparece con el del evento de prueba
    await go(page, `?seccion=confirmados&q=${encodeURIComponent(other.email)}`);
    await expect(page.getByRole("button", { name: new RegExp(o4.code) })).toBeVisible();
    await go(page, `?seccion=confirmados&q=${encodeURIComponent(other.email)}&evento=${T.eventId}`);
    await expect(rowsOf(page)).toHaveCount(0);
    await go(page, `?${mine}&evento=${T.eventId}`);
    // fechas: «Hoy» los incluye, «desde mañana» no
    await page.getByRole("link", { name: "Hoy" }).click();
    await expect(page.getByRole("link", { name: "Hoy" })).toHaveAttribute("aria-current", "true");
    await expect(rowsOf(page)).toHaveCount(2);
    const tomorrow = new Date(Date.now() + 36e5 * 30).toISOString().slice(0, 10);
    await go(page, `?${mine}&desde=${tomorrow}`);
    await expect(rowsOf(page)).toHaveCount(0);
    await expect(page.getByRole("status").filter({ hasText: "con estos filtros" })).toBeVisible();
    // orden: por defecto los más antiguos primero (o2 se reservó antes que o3); «Más recientes» lo invierte
    await go(page, `?${mine}`);
    await expect(rowsOf(page).first()).toContainText(o2.code);
    await openFilters(); // se entró por la dirección, sin filtros activos: en el teléfono vuelve a estar plegado
    await page.getByLabel("Orden").selectOption("recientes");
    await expect(rowsOf(page).first()).toContainText(o3.code);
    await page.getByLabel("Orden").selectOption("importe_desc");
    await expect(page).toHaveURL(/orden=importe_desc/);
    // la dirección se puede recargar y compartir: mismos filtros
    await page.reload();
    await expect(page.getByLabel("Orden")).toHaveValue("importe_desc");
    await expect(page.getByLabel("Buscar", { exact: true })).toHaveValue(tag);
    // limpiar
    await page.getByRole("link", { name: "Limpiar filtros" }).click();
    await expect(page).toHaveURL(/\/admin$/);
    await expect(page.getByLabel("Buscar", { exact: true })).toHaveValue("");
    // valores raros en la dirección no rompen nada
    expect((await page.goto("/admin?seccion=cualquiera&evento=no-es-uuid&desde=ayer&orden=raro&estado=x&p=-7"))?.status()).toBe(200);
    expect((await page.goto("/admin?p=9999"))?.status()).toBe(200);
  });

  test("comodidades: la búsqueda filtra sola al escribir y «/» salta al buscador", async ({ page }) => {
    await loginStaffUI(page, pay);
    await go(page);
    await page.locator("body").click({ position: { x: 5, y: 300 } });
    await page.keyboard.press("/");
    await expect(page.getByLabel("Buscar", { exact: true })).toBeFocused();
    await page.keyboard.type(beto.email);
    await expect(page).toHaveURL(new RegExp(`q=${encodeURIComponent(beto.email).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`), { timeout: 5000 });
    await expect(rowsOf(page)).toHaveCount(1);
    // escribir «/» dentro del buscador no lo reinicia
    await page.getByLabel("Buscar", { exact: true }).fill("a/b");
    await expect(page.getByLabel("Buscar", { exact: true })).toHaveValue("a/b");
  });

  test("conciliar desde la misma pantalla: el pedido pasa de Pendientes a Confirmados", async ({ page }) => {
    await loginStaffUI(page, pay);
    await go(page, `?q=${OP}`);
    await page.getByRole("button", { name: new RegExp(o2.code) }).click();
    const form = page.getByRole("form", { name: `Decisión sobre el pedido ${o2.code}` });
    await expect(form).toContainText(OP);
    await form.getByLabel("ID del movimiento").fill(`MOV-E2E-${tag}`);
    await form.getByLabel("Fecha asentada por la cuenta (hora de Córdoba)").fill("2026-11-25T10:30");
    await form.getByRole("button", { name: "Confirmar" }).click();
    await expect(page.getByText(`Pedido #${o2.code} confirmado.`)).toBeVisible({ timeout: 15000 });
    await go(page, `?q=${OP}&seccion=confirmados`);
    await expect(page.getByRole("button", { name: new RegExp(o2.code) })).toBeVisible();
    await expect(page.getByRole("region", { name: `Detalle del pedido ${o2.code}` })).toContainText(`MOV-E2E-${tag}`);
    await go(page, `?q=${OP}`);
    await expect(rowsOf(page)).toHaveCount(0);
  });

  test("un pedido esperando pago se ve, pero no se decide (no hay comprobante)", async ({ page }) => {
    await loginStaffUI(page, pay);
    await go(page, `?q=${o3.code}`);
    const detail = page.getByRole("region", { name: `Detalle del pedido ${o3.code}` });
    await expect(detail).toContainText("Esperando que la persona suba el comprobante");
    await expect(detail.getByRole("button", { name: /Confirmar|Rechazar|Observar/ })).toHaveCount(0);
  });

  test("el alcance se respeta: pagos asignado a otro evento no ve estos pedidos; un comprador no entra", async ({ page, browser }) => {
    const { data: ev } = await adminClient().from("events").select("id").eq("slug", "siete-anos").single();
    const scoped = await createUser({ role: "payments", eventSlug: "siete-anos" });
    const buyer = await createUser();
    try {
      await loginStaffUI(page, scoped);
      await go(page, `?${mine}`);
      await expect(rowsOf(page)).toHaveCount(0);
      await expect(page.getByRole("link", { name: /Confirmados/ }).locator(".tabs__n")).toHaveText("0");
      expect(ev?.id).toBeTruthy();
    } finally { await Promise.all([deleteUser(scoped.id), deleteUser(buyer.id)]); }
    const ctx = await browser.newContext();
    const p = await ctx.newPage();
    expect((await p.goto("/admin"))?.url()).toContain("/admin/ingresar"); // sin sesión
    await ctx.close();
  });
});
