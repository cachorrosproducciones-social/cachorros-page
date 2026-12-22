import { expect, test } from "@playwright/test";
import { adminClient, createTestEvent, createUser, deleteUser, dropTestEvent, type TestUser } from "../helpers/local";
import { expectHealthyPage, openPanelMenu } from "./helpers";

// Puerta: /puerta tiene su propio ingreso. El rol «Puerta» solo elige un evento activo y escanea; administración usa el
// panel completo, con la sección «Puerta» (/admin/puerta). El botón «Puerta» ya no está en el detalle del evento.

let admin: TestUser, door: TestUser, doorAll: TestUser;
let evA: Awaited<ReturnType<typeof createTestEvent>>, evB: Awaited<ReturnType<typeof createTestEvent>>;
test.beforeAll(async () => {
  [evA, evB] = await Promise.all([createTestEvent({ quota: 2 }), createTestEvent({ quota: 2 })]);
  await adminClient().from("events").update({ starts_at: new Date(Date.now() + 3600_000).toISOString() }).in("id", [evA.eventId, evB.eventId]);
  [admin, door, doorAll] = await Promise.all([createUser({ role: "admin" }), createUser({ role: "door", eventSlug: evA.slug }), createUser({ role: "door" })]);
});
test.afterAll(async () => {
  await Promise.all([admin, door, doorAll].map((u) => deleteUser(u.id)));
  await Promise.all([evA, evB].map((e) => dropTestEvent(e.eventId)));
});

async function loginAtDoor(page: import("@playwright/test").Page, user: TestUser) {
  await page.goto("/puerta");
  await page.getByLabel("Correo electrónico").fill(user.email);
  await page.getByLabel("Contraseña").fill(user.password);
  await page.getByRole("button", { name: "Ingresar a la puerta" }).click();
}

test("el rol Puerta ingresa por /puerta y solo ve el selector de sus eventos y el escáner", async ({ page }) => {
  await loginAtDoor(page, door);
  await expect(page.getByRole("heading", { level: 1, name: `Puerta · Evento de prueba ${evA.slug}` })).toBeVisible({ timeout: 15000 });
  const select = page.getByLabel("Evento");
  await expect(select.locator("option")).toHaveCount(1); // solo el evento asignado
  await expect(page.getByRole("link", { name: /Escanear entradas/ })).toBeVisible();
  await expect(page.getByRole("link", { name: /Lista de entradas/ })).toBeVisible();
  await expect(page.locator(".side, .dash")).toHaveCount(0); // sin panel
  await page.goto("/admin");
  await expect(page).toHaveURL(/\/puerta$/);
  // cerrar sesión vuelve al ingreso de la puerta
  await page.getByRole("button", { name: "Cerrar sesión" }).click();
  await expect(page).toHaveURL(/\/puerta$/);
  await expect(page.getByRole("button", { name: "Ingresar a la puerta" })).toBeVisible();
});

test("una puerta con todos los eventos elige entre los activos por fecha y el escáner cambia de evento", async ({ page }) => {
  await loginAtDoor(page, doorAll);
  const select = page.getByLabel("Evento");
  await expect(select).toBeVisible({ timeout: 15000 });
  const options = await select.locator("option").allTextContents();
  expect(options.length).toBeGreaterThan(1);
  expect(options.length).toBeLessThanOrEqual(30);
  for (const o of options) expect(o).toMatch(/ \d{2}-\d{2}-\d{4}$/); // nombre + fecha, sin hora
  const second = await select.locator("option").nth(1).getAttribute("value");
  await select.selectOption(second!);
  await expect(page).toHaveURL((u) => u.pathname === "/puerta" && u.searchParams.get("evento") === second);
  await expect(page.getByRole("heading", { level: 1, name: new RegExp(`^Puerta · ${options[1]!.replace(/ \d{2}-\d{2}-\d{4}$/, "")}`) })).toBeVisible();
  expect((await page.goto("/puerta?evento=cs9999"))?.status()).toBe(404);
});

test("administración: /puerta lleva al panel, que tiene la sección Puerta con el mismo escáner", async ({ page }) => {
  await loginAtDoor(page, admin);
  await expect(page).toHaveURL(/\/admin\/puerta$/, { timeout: 15000 });
  await openPanelMenu(page);
  await expect(page.getByRole("navigation", { name: "Panel de administración" }).getByRole("link", { name: "Puerta" })).toHaveAttribute("aria-current", "page");
  await expect(page.getByRole("heading", { level: 1, name: "Puerta" })).toBeVisible();
  await expect(page.getByRole("heading", { level: 2, name: /^Puerta · / })).toBeVisible();
  await expect(page.getByLabel("Evento")).toBeVisible();
  await expectHealthyPage(page, "/admin/puerta");
  // el detalle del evento ya no tiene el botón «Puerta»
  await page.goto("/admin/eventos/cs0001");
  await expect(page.getByRole("link", { name: "Puerta", exact: true }).and(page.locator(".sp__body *"))).toHaveCount(0);
  await expect(page.locator('.sp__body a[href^="/puerta"]')).toHaveCount(0);
});
