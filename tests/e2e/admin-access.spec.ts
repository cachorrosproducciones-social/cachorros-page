import { expect, test } from "@playwright/test";
import { createUser, deleteUser, type TestUser } from "../helpers/local";
import { loginStaffUI, openAccountMenu, openPanelMenu } from "./helpers";

// El panel vive en /admin, con su PROPIA puerta de ingreso (/admin/ingresar): no se entra con una cuenta de comprador,
// la cuenta del personal no ingresa por la puerta de los compradores, y el sitio público no enlaza al panel.

let admin: TestUser, payer: TestUser, door: TestUser, buyer: TestUser;
test.beforeAll(async () => { [admin, payer, door, buyer] = await Promise.all([createUser({ role: "admin" }), createUser({ role: "payments" }), createUser({ role: "door", eventSlug: "noche-de-salsa-y-bachata" }), createUser()]); });
test.afterAll(async () => { await Promise.all([admin, payer, door, buyer].map((u) => deleteUser(u.id))); });

// Dos sesiones independientes: la del sitio (compradores) y la del panel (personal), cada una en su cookie.
const SITE = "sb-cachorros-auth-token", STAFF = "sb-cachorros-staff-token";
const sessionIn = async (page: import("@playwright/test").Page, prefix: string) => (await page.context().cookies()).some((c) => c.name.startsWith(prefix) && c.value.length > 10);
const hasSession = async (page: import("@playwright/test").Page) => (await sessionIn(page, SITE)) || (await sessionIn(page, STAFF));

test.describe("el panel está en /admin y tiene su propia puerta", () => {
  test("sin sesión, /admin y la puerta (/puerta) llevan al ingreso del personal, no al de los compradores", async ({ page }) => {
    for (const [route, next] of [["/admin", "%2Fadmin"], ["/admin/usuarios", "%2Fadmin%2Fusuarios"]] as const) {
      await page.goto(route);
      await expect(page).toHaveURL(new RegExp(`/admin/ingresar\\?next=${next}$`));
      await expect(page.getByRole("heading", { level: 1, name: "Ingreso del personal" })).toBeVisible();
    }
    // la puerta tiene su propio ingreso en /puerta (la dirección vieja con el slug lleva ahí, con el evento ya elegido)
    await page.goto("/puerta/noche-de-salsa-y-bachata");
    await expect(page).toHaveURL(/\/puerta\?evento=cs0001$/);
    await expect(page.getByRole("heading", { level: 1, name: "Ingreso del personal" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Ingresar a la puerta" })).toBeVisible();
  });

  test("las direcciones viejas /produccion siguen llevando al panel nuevo", async ({ request }) => {
    const r = await request.get("/produccion/usuarios", { maxRedirects: 0 });
    expect(r.status()).toBe(308);
    expect(r.headers()["location"]).toContain("/admin/usuarios");
  });

  test("una cuenta de comprador NO entra por la puerta del personal y no queda con sesión abierta", async ({ page }) => {
    await page.goto("/admin/ingresar");
    await page.getByLabel("Correo electrónico").fill(buyer.email);
    await page.getByLabel("Contraseña").fill(buyer.password);
    await page.getByRole("button", { name: "Ingresar al panel" }).click();
    await expect(page.locator('.alert[role="alert"]')).toContainText("no coinciden con una cuenta del personal");
    await expect(page).toHaveURL(/\/admin\/ingresar/);
    await expect.poll(() => hasSession(page)).toBe(false); // se cerró la sesión que se abrió un instante
    // y aunque pruebe la dirección a mano, no ve nada
    expect((await page.goto("/admin/usuarios"))?.url()).toContain("/admin/ingresar");
    // el mensaje es el mismo que con una clave incorrecta: no revela qué falló
    await page.getByLabel("Correo electrónico").fill(buyer.email);
    await page.getByLabel("Contraseña").fill("clave-incorrecta-123");
    await page.getByRole("button", { name: "Ingresar al panel" }).click();
    await expect(page.locator('.alert[role="alert"]')).toContainText("no coinciden con una cuenta del personal");
  });

  test("la cuenta del personal NO ingresa por la puerta de los compradores", async ({ page }) => {
    for (const u of [admin, payer, door]) {
      await page.goto("/ingresar");
      await page.getByLabel("Correo electrónico").fill(u.email);
      await page.getByLabel("Contraseña").fill(u.password);
      await page.getByRole("button", { name: "Ingresar" }).click();
      await expect(page.locator('.alert[role="alert"], .err').first()).toContainText("del personal");
      await expect.poll(() => hasSession(page)).toBe(false);
      expect((await page.goto("/admin"))?.url()).toContain("/admin/ingresar");
    }
    // ni siquiera con «next» hacia el panel
    await page.goto("/ingresar?next=%2Fadmin");
    await page.getByLabel("Correo electrónico").fill(admin.email);
    await page.getByLabel("Contraseña").fill(admin.password);
    await page.getByRole("button", { name: "Ingresar" }).click();
    await expect.poll(() => hasSession(page)).toBe(false);
  });

  test("el personal entra por /admin/ingresar, llega al panel y puede cerrar sesión desde el panel", async ({ page }) => {
    await loginStaffUI(page, admin, "/admin/usuarios");
    await expect(page).toHaveURL(/\/admin\/usuarios/);
    expect((await page.goto("/admin/eventos"))?.status()).toBe(200);
    // ya con sesión, la puerta no pide nada más: lo lleva al panel
    await page.goto("/admin/ingresar");
    await expect(page).toHaveURL(/\/admin$/);
    await openPanelMenu(page);
    await page.getByRole("button", { name: "Cerrar sesión" }).click();
    await expect(page).toHaveURL(/\/admin\/ingresar/);
    expect((await page.goto("/admin/eventos"))?.url()).toContain("/admin/ingresar");
  });

  test("las sesiones del panel y del sitio no se pisan: entrar o salir de una no toca la otra", async ({ page }) => {
    // 1. el personal entra al panel
    await loginStaffUI(page, admin, "/admin/eventos");
    expect(await sessionIn(page, STAFF)).toBe(true);
    expect(await sessionIn(page, SITE)).toBe(false); // el panel no abre sesión en el sitio
    // 2. en el MISMO navegador, una cuenta de comprador entra al sitio
    await page.goto("/ingresar");
    await page.getByLabel("Correo electrónico").fill(buyer.email);
    await page.getByLabel("Contraseña").fill(buyer.password);
    await page.getByRole("button", { name: "Ingresar" }).click();
    await page.waitForURL((u) => !u.pathname.startsWith("/ingresar"));
    expect((await page.goto("/cuenta"))?.url()).toContain("/cuenta");
    expect((await page.goto("/admin/eventos"))?.status()).toBe(200); // el panel sigue abierto
    // 3. el comprador cierra su sesión: el panel sigue
    await page.goto("/cuenta");
    await openAccountMenu(page);
    await page.getByRole("button", { name: "Cerrar sesión" }).click();
    await page.waitForURL((u) => u.pathname === "/");
    expect(await sessionIn(page, SITE)).toBe(false);
    expect((await page.goto("/admin/eventos"))?.status()).toBe(200);
    // 4. vuelve a entrar el comprador y ahora sale el personal: el sitio sigue
    await page.goto("/ingresar");
    await page.getByLabel("Correo electrónico").fill(buyer.email);
    await page.getByLabel("Contraseña").fill(buyer.password);
    await page.getByRole("button", { name: "Ingresar" }).click();
    await page.waitForURL((u) => !u.pathname.startsWith("/ingresar"));
    await page.goto("/admin/eventos");
    await openPanelMenu(page);
    await page.getByRole("button", { name: "Cerrar sesión" }).click();
    await expect(page).toHaveURL(/\/admin\/ingresar/);
    expect(await sessionIn(page, STAFF)).toBe(false);
    expect((await page.goto("/cuenta"))?.url()).toContain("/cuenta"); // el comprador sigue adentro
  });

  test("una cuenta del personal que se equivoca de puerta no pierde su sesión del panel", async ({ page }) => {
    await loginStaffUI(page, admin, "/admin/eventos");
    await page.goto("/ingresar");
    await page.getByLabel("Correo electrónico").fill(admin.email);
    await page.getByLabel("Contraseña").fill(admin.password);
    await page.getByRole("button", { name: "Ingresar" }).click();
    await expect(page.locator('.alert[role="alert"], .err').first()).toContainText("del personal");
    expect(await sessionIn(page, SITE)).toBe(false);
    expect((await page.goto("/admin/eventos"))?.status()).toBe(200); // el rechazo no cerró la sesión del panel
  });

  test("pagos y puerta entran por la misma puerta; cada uno ve solo lo suyo", async ({ page }) => {
    await loginStaffUI(page, payer);
    expect((await page.goto("/admin"))?.status()).toBe(200);
    expect((await page.goto("/admin/usuarios"))?.status()).toBe(404);
    await page.context().clearCookies();
    await loginStaffUI(page, door, "/puerta/noche-de-salsa-y-bachata");
    expect((await page.goto("/puerta/noche-de-salsa-y-bachata"))?.status()).toBe(200);
    await page.goto("/admin"); // la puerta no tiene panel: la lleva a su lugar de trabajo
    await expect(page).toHaveURL(/\/puerta$/);
  });

  test("el sitio público no enlaza al panel, no lo lista en el sitemap y el panel no se indexa", async ({ page, request }) => {
    for (const route of ["/", "/eventos", "/galeria", "/ingresar", "/registro", "/cuenta"]) {
      await page.goto(route);
      const hrefs = await page.$$eval("a[href]", (as) => as.map((a) => a.getAttribute("href") ?? ""));
      expect(hrefs.filter((h) => /^\/(admin|produccion)(\/|$)/.test(h)), `enlaces al panel en ${route}`).toEqual([]);
    }
    const sitemap = await (await request.get("/sitemap.xml")).text();
    expect(sitemap).not.toMatch(/\/admin|\/produccion/);
    await page.goto("/admin/ingresar");
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
  });
});
