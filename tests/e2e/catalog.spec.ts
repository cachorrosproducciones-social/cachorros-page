import { expect, test } from "@playwright/test";

// T01 (público): lo publicado se ve, el borrador no existe en ninguna superficie, los estados se entienden.

test("el borrador no aparece en agenda, portada, galería, ficha directa ni sitemap", async ({ page, request }) => {
  for (const route of ["/", "/eventos", "/galeria"]) {
    await page.goto(route);
    await expect(page.getByText("Borrador sin publicar")).toHaveCount(0);
  }
  const res = await page.goto("/eventos/borrador-no-publico");
  expect(res?.status()).toBe(404);
  const title = await page.title();
  expect(title).not.toContain("Borrador");

  const sitemap = await (await request.get("/sitemap.xml")).text();
  expect(sitemap).toContain("/eventos/noche-de-salsa-y-bachata");
  expect(sitemap).not.toContain("borrador-no-publico");
});

test("la agenda muestra estados con texto: a la venta, próximamente y agotado", async ({ page }) => {
  await page.goto("/eventos");
  await expect(page.getByRole("link", { name: /Noche de Salsa y Bachata/ })).toContainText("Entradas a la venta");
  await expect(page.getByRole("link", { name: /Fusión de fin de año/ })).toContainText(/Venta desde el \d+ de/);
  await expect(page.getByRole("link", { name: /Bachata sensual/ })).toContainText("Agotado");
});

test("la ficha muestra fecha en hora de Córdoba, lugar y precio del catálogo", async ({ page }) => {
  await page.goto("/eventos/noche-de-salsa-y-bachata");
  await expect(page.getByRole("heading", { level: 1, name: "Noche de Salsa y Bachata" })).toBeVisible();
  await expect(page.getByText("Sábado 12 de diciembre de 2026, 22:00 h")).toBeVisible();
  await expect(page.getByText("Salón de ejemplo, Alta Gracia").first()).toBeVisible();
  await expect(page.getByText("$ 12.000").first()).toBeVisible();
});

test("la galería lista solo ediciones finalizadas", async ({ page }) => {
  await page.goto("/galeria");
  await expect(page.getByRole("term").filter({ hasText: "Encuentro de invierno" })).toBeVisible();
  await expect(page.getByText("Noche de Salsa y Bachata")).toHaveCount(0);
});

test("la portada enlaza la compra a la fecha a la venta", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("main").getByRole("link", { name: "Sacá tu entrada" }).first()).toHaveAttribute("href", /\/(eventos|comprar)\/noche-de-salsa-y-bachata/);
});

test("el enlace viejo /archivo redirige a /galeria y la sección se llama Ustedes!", async ({ page, request }) => {
  const res = await request.get("/archivo", { maxRedirects: 0 });
  expect(res.status()).toBe(308);
  expect(res.headers()["location"]).toContain("/galeria");
  await page.goto("/archivo");
  await expect(page).toHaveURL(/\/galeria$/);
  await expect(page.getByRole("heading", { level: 1, name: "Ustedes!" })).toBeVisible();
  await expect(page.getByText("Archivo", { exact: true })).toHaveCount(0);
});

test("la navegación empieza por Inicio, vuelve a la portada y ya no tiene «Cómo comprar»", async ({ page, isMobile }) => {
  await page.goto("/eventos");
  const nav = page.getByRole("navigation", { name: "Principal" });
  const header = page.getByRole("banner", { includeHidden: true });
  if (isMobile) {
    // En móvil no hay barra inferior: el único menú es la hoja del botón hamburguesa.
    await expect(page.locator("nav.tabbar")).toHaveCount(0);
    await expect(header).toBeHidden();
    await page.evaluate(() => window.scrollTo({ top: 80, behavior: "instant" }));
    await expect(header).toBeVisible();
    await expect(header).toHaveCSS("position", "fixed");
    await page.getByRole("button", { name: "Abrir menú" }).click();
    const sheet = page.getByRole("dialog", { name: "Menú" });
    await expect(sheet.getByRole("link").first()).toHaveText("Inicio");
    await expect(sheet.getByRole("link", { name: "Cómo comprar" })).toHaveCount(0);
    await sheet.getByRole("link", { name: "Inicio" }).click();
    await expect(page).toHaveURL(/\/$/);
    await expect(header).toBeHidden();
    return;
  } else {
    await expect(header).toBeVisible();
    await expect(header).toHaveCSS("position", "sticky");
    await expect(nav.getByRole("link").first()).toHaveText("Inicio");
    await expect(nav.getByRole("link", { name: "Cómo comprar" })).toHaveCount(0);
    await nav.getByRole("link", { name: "Inicio" }).click();
  }
  await expect(page).toHaveURL(/\/$/);
  await expect(nav.getByRole("link", { name: "Inicio", exact: true })).toHaveAttribute("aria-current", "page");
});
