import { expect, test } from "@playwright/test";
import { adminClient, createUser, deleteUser, reserveAs, type TestUser } from "../helpers/local";
import { expectHealthyPage, loginUI, loginStaffUI } from "./helpers";

const PUBLIC = ["/", "/eventos", "/eventos/noche-de-salsa-y-bachata", "/eventos/bachata-sensual", "/eventos/fusion-de-fin-de-ano", "/galeria", "/registro", "/ingresar", "/recuperar", "/privacidad", "/condiciones"];
const BUYER = ["/cuenta", "/cuenta/entradas", "/cuenta/pedidos/{code}", "/cuenta/nueva-clave", "/comprar/noche-de-salsa-y-bachata"];
const STAFF = ["/admin", "/admin/eventos", "/admin/eventos/nuevo", "/admin/eventos/{evento}", "/admin/correos", "/admin/resumen", "/admin/entradas", "/admin/usuarios", "/admin/sitio", "/admin/sitio/portada", "/admin/sitio/apariencia", "/puerta/noche-de-salsa-y-bachata"];

test.describe("rutas públicas", () => {
  for (const route of PUBLIC) {
    test(`${route}: consola limpia, sin fallos de red, sin desborde, axe limpio`, async ({ page }) => {
      await expectHealthyPage(page, route);
    });
  }
});

test.describe("rutas con sesión de comprador", () => {
  let user: TestUser;
  let code: string;
  test.beforeAll(async () => { user = await createUser(); code = (await reserveAs(user)).code; });
  test.afterAll(async () => { await deleteUser(user.id); });

  for (const route of BUYER) {
    test(`${route}: consola limpia, sin fallos de red, sin desborde, axe limpio`, async ({ page }) => {
      await loginUI(page, user);
      await expectHealthyPage(page, route.replace("{code}", code));
    });
  }
});

test.describe("rutas de personal (administración)", () => {
  let admin: TestUser;
  let eventId: string;
  test.beforeAll(async () => {
    admin = await createUser({ role: "admin" });
    eventId = (await adminClient().from("events").select("id").eq("slug", "noche-de-salsa-y-bachata").single()).data!.id;
  });
  test.afterAll(async () => { await deleteUser(admin.id); });

  for (const route of STAFF) {
    test(`${route}: consola limpia, sin fallos de red, sin desborde, axe limpio`, async ({ page }) => {
      await loginStaffUI(page, admin);
      await expectHealthyPage(page, route.replace("{evento}", eventId));
    });
  }
});

test.describe("salud y 404", () => {
  test("salud: la app responde y la ruta a Supabase está resuelta", async ({ request }) => {
    const res = await request.get("/api/health");
    expect((await res.json()).app).toBe("ok");
    expect(res.status()).toBe(200);
  });

  test("una fecha inexistente muestra la página 404 de la marca", async ({ page }) => {
    const res = await page.goto("/eventos/no-existe");
    expect(res?.status()).toBe(404);
    await expect(page.getByRole("heading", { name: "No encontramos esa página" })).toBeVisible();
  });
});
