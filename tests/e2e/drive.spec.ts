import { expect, test } from "@playwright/test";
import { createUser, deleteUser, type TestUser } from "../helpers/local";
import { loginStaffUI } from "./helpers";

// Google Drive: control de acceso. La conexión real con Google no se prueba acá (requiere la cuenta y el consentimiento del propietario).
test.describe("archivos en Drive", () => {
  let admin: TestUser, payer: TestUser;
  test.beforeAll(async () => { [admin, payer] = await Promise.all([createUser({ role: "admin" }), createUser({ role: "payments" })]); });
  test.afterAll(async () => { await Promise.all([admin, payer].map((u) => deleteUser(u.id))); });

  test("las rutas de Drive rechazan a quien no es administrador y a otros sitios", async ({ page, request }) => {
    const folder = { name: "x", parentId: "1234567890ab" };
    expect((await request.get("/api/admin/drive/connect", { maxRedirects: 0 })).status()).toBe(401);
    expect((await request.post("/api/admin/drive/folders", { data: folder })).status()).toBe(401);
    expect((await request.post("/api/admin/drive/upload", { data: {} })).status()).toBe(401);
    await loginStaffUI(page, payer);
    expect((await page.request.post("/api/admin/drive/folders", { data: folder })).status()).toBe(403);
    expect((await page.goto("/admin/drive"))?.status()).toBe(404);
    await page.context().clearCookies();
    await loginStaffUI(page, admin);
    expect((await page.request.post("/api/admin/drive/disconnect", { headers: { origin: "https://evil.example" }, maxRedirects: 0 })).status()).toBe(403);
  });

  test("el administrador entra a la sección y ve en qué estado está", async ({ page }) => {
    await loginStaffUI(page, admin);
    const response = await page.goto("/admin/drive");
    expect(response?.status()).toBe(200);
    // Los archivos se suben directo a Google desde el panel: la política de contenido lo permite solo ahí.
    expect(response?.headers()["content-security-policy"]).toContain("https://www.googleapis.com");
    await expect(page.getByRole("heading", { level: 1, name: "Archivos en Drive" })).toBeVisible();
    await expect(page.getByRole("heading", { name: /Falta configurar|Drive sin conectar|Hay que volver a conectar/ }).or(page.getByText(/^Conectado/))).toBeVisible();
    const home = await page.request.get("/");
    expect(home.headers()["content-security-policy"]).not.toContain("googleapis");
  });
});
