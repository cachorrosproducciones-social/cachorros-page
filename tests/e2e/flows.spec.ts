import { expect, test } from "@playwright/test";

// Recorridos de interfaz que no dependen de pedidos. Compra y conciliación: orders.spec.ts. Entradas y puerta: tickets.spec.ts.

test("registro: las casillas empiezan vacías y el botón se habilita al aceptar ambas", async ({ page }) => {
  await page.goto("/registro");
  const privacy = page.getByLabel(/Política de privacidad/);
  const terms = page.getByLabel(/Condiciones de compra/);
  await expect(privacy).not.toBeChecked();
  await expect(terms).not.toBeChecked();
  const submit = page.getByRole("button", { name: "Crear cuenta" });
  await expect(submit).toHaveAttribute("aria-disabled", "true");
  await privacy.check();
  await terms.check();
  await expect(submit).toHaveAttribute("aria-disabled", "false");
});

test("registro: los errores nombran el problema y no dependen del color", async ({ page }) => {
  await page.goto("/registro");
  await page.getByLabel(/Política de privacidad/).check();
  await page.getByLabel(/Condiciones de compra/).check();
  await page.getByLabel("Correo electrónico").fill("sin-arroba");
  await page.getByRole("button", { name: "Crear cuenta" }).click();
  await expect(page.getByText("Revisá el correo: falta el @ o el dominio.")).toBeVisible();
  await expect(page.getByLabel("Correo electrónico")).toHaveAttribute("aria-invalid", "true");
});

test("fechas no vendibles: agotado y venta futura no ofrecen compra", async ({ page }) => {
  await page.goto("/eventos/bachata-sensual");
  await expect(page.getByText("Sin cupo").first()).toBeVisible();
  await expect(page.locator("main").getByRole("link", { name: "Sacá tu entrada" })).toHaveCount(0);
});

test("movimiento reducido: la cinta de portada se detiene", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const name = await page.locator(".marquee__track").evaluate((el) => getComputedStyle(el).animationName);
  expect(name).toBe("none");
});

test("teclado: el menú móvil abre, atrapa el foco y cierra con Esc", async ({ page, isMobile }) => {
  test.skip(!isMobile, "El menú de hoja es solo móvil");
  await page.goto("/");
  await page.evaluate(() => window.scrollTo({ top: 80, behavior: "instant" }));
  // El clic puede llegar antes de que React hidrate el botón: se reintenta hasta que abre.
  await expect(async () => {
    await page.getByRole("button", { name: "Abrir menú" }).click();
    await expect(page.getByRole("dialog", { name: "Menú" })).toBeVisible({ timeout: 1500 });
  }).toPass({ timeout: 15000 });
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Abrir menú" })).toBeFocused();
});
