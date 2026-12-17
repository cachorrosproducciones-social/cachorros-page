import { expect, test } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { adminClient, createUser, deleteUser, PASSWORD, waitForMailLink, type TestUser } from "../helpers/local";
import { loginUI, loginStaffUI, openAccountMenu } from "./helpers";

// T02 / T07: registro real con correo capturado, verificación, recuperación y control de acceso.

test("registro completo: casillas vacías → correo → confirmación → sesión → aceptación persistida (REQ-02)", async ({ page }) => {
  const email = `e2e-${randomUUID().slice(0, 8)}@example.test`;
  await page.goto("/registro?next=/comprar/noche-de-salsa-y-bachata");

  const privacy = page.getByLabel(/Política de privacidad/);
  const terms = page.getByLabel(/Condiciones de compra/);
  await expect(privacy).not.toBeChecked();
  await expect(terms).not.toBeChecked();
  await expect(page.getByRole("button", { name: "Crear cuenta" })).toHaveAttribute("aria-disabled", "true");

  const name = `Registro ${email.slice(4, 12)}`;
  await page.getByLabel("Nombre y apellido").fill(name);
  await page.getByLabel("Correo electrónico").fill(email);
  await page.getByLabel("Contraseña").fill(PASSWORD);
  await page.getByLabel("Celular / WhatsApp").fill("0351 15 123-4567");
  await privacy.check();
  await terms.check();
  await page.getByRole("button", { name: "Crear cuenta" }).click();
  await expect(page.getByText(/Si ese correo todavía no tiene cuenta/)).toBeVisible();

  // Antes de confirmar: no se puede ingresar y se ofrece reenviar.
  await page.goto("/ingresar");
  await page.getByLabel("Correo electrónico").fill(email);
  await page.getByLabel("Contraseña").fill(PASSWORD);
  await page.getByRole("button", { name: "Ingresar" }).click();
  await expect(page.getByText(/Todavía no confirmaste tu correo/)).toBeVisible();

  // Confirmación: se abre el enlace del correo en el MISMO navegador (flujo PKCE).
  const link = await waitForMailLink(email);
  await page.goto(link);
  await page.waitForURL(/\/comprar\/noche-de-salsa-y-bachata/, { timeout: 15000 }); // retorno seguro a la fecha elegida
  await expect(page.getByRole("heading", { name: "Tu entrada" })).toBeVisible();

  // La sesión es válida en el servidor (contenedor): la cuenta muestra el perfil.
  await page.goto("/cuenta");
  await expect(page.getByText(name)).toBeVisible();
  await expect(page.getByText(email)).toBeVisible();
  await expect(page.getByText("Aceptaste las versiones vigentes")).toBeVisible();

  const { data: list } = await adminClient().auth.admin.listUsers({ perPage: 200 });
  const created = list.users.find((x) => x.email === email)!;
  const { data: acc } = await adminClient().from("acceptances").select("kind").eq("user_id", created.id);
  expect(acc).toHaveLength(2);
  await deleteUser(created.id);
});

test("un correo ya registrado recibe la misma respuesta que un alta nueva (sin enumeración)", async ({ page }) => {
  const existing = await createUser();
  await page.goto("/registro");
  await page.getByLabel("Nombre y apellido").fill("Otra Persona");
  await page.getByLabel("Correo electrónico").fill(existing.email);
  await page.getByLabel("Contraseña").fill(PASSWORD);
  await page.getByLabel(/Política de privacidad/).check();
  await page.getByLabel(/Condiciones de compra/).check();
  await page.getByRole("button", { name: "Crear cuenta" }).click();
  await expect(page.getByText(/Si ese correo todavía no tiene cuenta/)).toBeVisible();
  await deleteUser(existing.id);
});

test("recuperación de contraseña: enlace por correo → contraseña nueva → ingreso", async ({ page }) => {
  const user = await createUser();
  await page.goto("/recuperar");
  await page.getByLabel("Correo electrónico").fill(user.email);
  await page.getByRole("button", { name: "Enviar enlace" }).click();
  await expect(page.getByText(/Si ese correo tiene cuenta/)).toBeVisible();

  const link = await waitForMailLink(user.email);
  await page.goto(link);
  await page.waitForURL(/\/cuenta\/nueva-clave/, { timeout: 15000 });
  const nueva = "Clave-Nueva-2026!";
  await page.getByLabel("Contraseña nueva").fill(nueva);
  await page.getByLabel("Repetí la contraseña").fill(nueva);
  await page.getByRole("button", { name: "Guardar contraseña" }).click();
  await expect(page.getByText("Cambiaste tu contraseña.")).toBeVisible();

  await page.request.post("/auth/logout");
  await page.context().clearCookies();
  await loginUI(page, { ...user, password: nueva });
  await expect(page).toHaveURL(/\/cuenta/);
  await deleteUser(user.id);
});

test("credenciales inválidas: mensaje genérico", async ({ page }) => {
  await page.goto("/ingresar");
  await page.getByLabel("Correo electrónico").fill("nadie@example.test");
  await page.getByLabel("Contraseña").fill("incorrecta-123");
  await page.getByRole("button", { name: "Ingresar" }).click();
  await expect(page.getByText("El correo o la contraseña no coinciden.")).toBeVisible();
});

test.describe("acceso a superficies privadas", () => {
  let buyer: TestUser;
  test.beforeAll(async () => { buyer = await createUser(); });
  test.afterAll(async () => { await deleteUser(buyer.id); });

  test("sin sesión: comprar y la cuenta llevan a ingresar y vuelven al destino", async ({ page }) => {
    await page.goto("/comprar/noche-de-salsa-y-bachata");
    await expect(page).toHaveURL(/\/ingresar\?next=%2Fcomprar%2Fnoche-de-salsa-y-bachata/);
    await page.getByLabel("Correo electrónico").fill(buyer.email);
    await page.getByLabel("Contraseña").fill(buyer.password);
    await page.getByRole("button", { name: "Ingresar" }).click();
    await page.waitForURL(/\/comprar\/noche-de-salsa-y-bachata/, { timeout: 15000 });
    await expect(page.getByRole("heading", { name: "Tu entrada" })).toBeVisible();
  });

  test("el parámetro next no admite redirecciones abiertas", async ({ page }) => {
    await loginUI(page, buyer, "https://evil.example/robo");
    await expect(page).toHaveURL(/\/cuenta$/);
    await page.context().clearCookies();
    await loginUI(page, buyer, "//evil.example");
    await expect(page).toHaveURL(/\/cuenta$/);
  });

  test("sin aceptación vigente no se compra: pasa por «Antes de comprar» y luego continúa", async ({ page }) => {
    const noAcc = await createUser({ accepted: false });
    await loginUI(page, noAcc, "/comprar/noche-de-salsa-y-bachata");
    await expect(page).toHaveURL(/\/cuenta\/aceptar/);
    await expect(page.getByRole("heading", { name: "Antes de comprar" })).toBeVisible();
    await page.getByRole("button", { name: "Acepto y continúo" }).click();
    await page.waitForURL(/\/comprar\/noche-de-salsa-y-bachata/);
    await expect(page.getByRole("heading", { name: "Tu entrada" })).toBeVisible();
    await deleteUser(noAcc.id);
  });

  test("fecha agotada: aun con cuenta no hay compra", async ({ page }) => {
    await loginUI(page, buyer);
    await page.goto("/comprar/bachata-sensual");
    await expect(page.getByText("Se agotaron las entradas")).toBeVisible();
    await expect(page.getByRole("button", { name: /Reservar y pagar/ })).toHaveCount(0);
  });

  test("un comprador no accede a producción ni a la puerta: su sesión del sitio no vale en el panel", async ({ page }) => {
    // La sesión de comprador vive en otra cookie que la del personal: para el panel es como no tener sesión.
    await loginUI(page, buyer);
    await page.goto("/admin");
    await expect(page).toHaveURL(/\/admin\/ingresar\?next=%2Fadmin$/);
    await expect(page.locator(".side, .dash")).toHaveCount(0); // nada del panel
    await page.goto("/puerta/noche-de-salsa-y-bachata");
    await expect(page.getByRole("heading", { level: 1, name: "Ingreso del personal" })).toBeVisible(); // la puerta pide su propio ingreso
    await expect(page.locator(".side, .dash, video, .scan")).toHaveCount(0);
    // y una sesión del personal SIN el rol pedido sigue respondiendo 404 (no se revela la superficie): ver «roles por evento»
  });

  test("sin sesión, el panel pide ingresar por la puerta del personal", async ({ page }) => {
    await page.goto("/admin");
    await expect(page).toHaveURL(/\/admin\/ingresar\?next=%2Fadmin/);
  });

  test("roles por evento: puerta solo del evento asignado; pagos no entra a la puerta", async ({ page }) => {
    const door = await createUser({ role: "door", eventSlug: "noche-de-salsa-y-bachata" });
    const pay = await createUser({ role: "payments" });
    await loginStaffUI(page, door);
    expect((await page.goto("/puerta/noche-de-salsa-y-bachata"))?.status()).toBe(200);
    expect((await page.goto("/puerta/fusion-de-fin-de-ano"))?.status()).toBe(404); // otro evento
    await page.goto("/admin");
    await expect(page).toHaveURL(/\/puerta$/); // sin panel: va a la puerta
    await page.context().clearCookies();
    await loginStaffUI(page, pay);
    expect((await page.goto("/admin"))?.status()).toBe(200);
    expect((await page.goto("/puerta/noche-de-salsa-y-bachata"))?.status()).toBe(404);
    await Promise.all([deleteUser(door.id), deleteUser(pay.id)]);
  });

  test("cerrar sesión: la cuenta vuelve a pedir ingreso", async ({ page }) => {
    await loginUI(page, buyer);
    await page.goto("/cuenta");
    await openAccountMenu(page);
    await page.getByRole("button", { name: "Cerrar sesión" }).click();
    await page.waitForURL("/");
    await page.goto("/cuenta");
    await expect(page).toHaveURL(/\/ingresar/);
  });
});
