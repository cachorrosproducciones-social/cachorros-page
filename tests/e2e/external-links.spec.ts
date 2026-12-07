import { expect, test } from "@playwright/test";

// Todo enlace hacia otro sitio (Instagram, WhatsApp, créditos, licencias) se abre en una pestaña nueva y con noopener:
// así no se interrumpe una compra en curso ni la pestaña nueva puede manipular a esta.
const ROUTES = ["/", "/eventos", "/eventos/noche-de-salsa-y-bachata", "/galeria", "/registro", "/ingresar", "/recuperar", "/privacidad", "/condiciones"];

for (const route of ROUTES) {
  test(`${route}: los enlaces externos abren en pestaña nueva con noopener noreferrer`, async ({ page, baseURL }) => {
    await page.goto(route);
    const origin = new URL(baseURL ?? "http://127.0.0.1:3000").origin;
    const bad = await page.evaluate((o) => {
      return Array.from(document.querySelectorAll<HTMLAnchorElement>("a[href]"))
        .filter((a) => /^https?:\/\//i.test(a.getAttribute("href") ?? "") && new URL(a.href).origin !== o)
        .filter((a) => a.target !== "_blank" || !/noopener/.test(a.rel) || !/noreferrer/.test(a.rel))
        .map((a) => a.href);
    }, origin);
    expect(bad, "enlaces externos sin target=_blank + noopener noreferrer").toEqual([]);
  });
}

test("Instagram y WhatsApp existen, abren en pestaña nueva y avisan a los lectores de pantalla", async ({ page, context }) => {
  await page.goto("/");
  const insta = page.getByRole("link", { name: /Instagram/ }).first();
  await expect(insta).toHaveAttribute("target", "_blank");
  await expect(insta).toHaveAccessibleName(/se abre en una pestaña nueva/);
  const wa = page.getByRole("link", { name: /Escribinos por WhatsApp/ });
  await expect(wa).toHaveAttribute("target", "_blank");

  // Comportamiento real: se abre una pestaña nueva y la actual queda donde estaba. (La navegación externa se intercepta: sin red.)
  await context.route(/instagram\.com|wa\.me|whatsapp\.com/, (r) => r.fulfill({ status: 200, contentType: "text/html", body: "<title>externo</title>" }));
  const before = page.url();
  const [popup] = await Promise.all([context.waitForEvent("page"), insta.click()]);
  await popup.waitForLoadState("domcontentloaded").catch(() => undefined);
  expect(popup.url()).toContain("instagram.com/cachorros.producciones");
  expect(page.url()).toBe(before);
  await popup.close();
});
