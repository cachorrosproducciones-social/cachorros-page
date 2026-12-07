import { expect, test, type Page } from "@playwright/test";
import { createUser, deleteUser, type TestUser } from "../helpers/local";
import { loginStaffUI } from "./helpers";

// Botón flotante de WhatsApp: enlace correcto al número de la responsable, colores de la marca, fijo abajo a la derecha,
// sin tapar la barra inferior del teléfono ni salirse de la pantalla en ningún tamaño, y ausente en las pantallas de personal.
const NUMBER = "5493547564055";
const wa = (page: Page) => page.getByRole("link", { name: /Escribinos por WhatsApp/ });

test.describe("botón de WhatsApp", () => {
  test("apunta al número de la responsable, abre en pestaña nueva y no filtra datos", async ({ page }) => {
    await page.goto("/");
    const link = wa(page);
    await expect(link).toBeVisible();
    const href = (await link.getAttribute("href"))!;
    const url = new URL(href);
    expect(url.origin + url.pathname).toBe(`https://wa.me/${NUMBER}`);
    expect(url.searchParams.get("text")).toMatch(/Cachorros/);
    await expect(link).toHaveAttribute("target", "_blank");
    expect(await link.getAttribute("rel")).toContain("noopener");
    await expect(link).toHaveAccessibleName(/\+54 9 3547 56-4055/);
  });

  test("usa los colores de WhatsApp: verde #25D366 con glifo blanco", async ({ page }) => {
    await page.goto("/");
    const style = await wa(page).evaluate((el) => {
      const cs = getComputedStyle(el);
      return { bg: cs.backgroundColor, fg: cs.color, fill: getComputedStyle(el.querySelector("svg")!).fill, radius: cs.borderRadius };
    });
    expect(style.bg).toBe("rgb(37, 211, 102)");
    expect(style.fg).toBe("rgb(255, 255, 255)");
    expect(style.fill).toBe("rgb(255, 255, 255)");
  });

  for (const [w, h] of [[320, 568], [390, 844], [568, 320], [768, 1024], [1280, 720], [1920, 1080], [3840, 2160]] as Array<[number, number]>) {
    test(`fijo abajo a la derecha, entero y sin tapar la barra inferior (${w}×${h})`, async ({ page }) => {
      await page.setViewportSize({ width: w, height: h });
      await page.goto("/");
      await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight / 2));
      const b = (await wa(page).boundingBox())!;
      // Dentro de la pantalla y pegado a la esquina inferior derecha.
      expect(b.x + b.width).toBeLessThanOrEqual(w);
      expect(b.y + b.height).toBeLessThanOrEqual(h);
      expect(w - (b.x + b.width)).toBeLessThan(40);
      expect(b.x).toBeGreaterThan(w / 2);
      expect(b.y).toBeGreaterThan(h / 2);
      expect(b.width).toBeGreaterThanOrEqual(44); // objetivo táctil
      // Sigue en el mismo lugar al desplazarse (position: fixed).
      await page.evaluate(() => window.scrollTo(0, 0));
      const b2 = (await wa(page).boundingBox())!;
      expect(Math.abs(b2.y - b.y)).toBeLessThan(1);
      // No existe barra de navegación inferior en ningún tamaño.
      await expect(page.locator("nav.tabbar")).toHaveCount(0);
    });
  }

  test("se puede usar con el teclado y muestra el foco", async ({ page, browserName }) => {
    test.skip(browserName === "webkit", "Safari no lleva el foco a enlaces con Tab por defecto");
    await page.goto("/registro");
    await wa(page).focus();
    await expect(wa(page)).toBeFocused();
    const shadow = await wa(page).evaluate((el) => getComputedStyle(el).boxShadow);
    expect(shadow).not.toBe("none");
  });

  test.describe("pantallas de personal", () => {
    let admin: TestUser;
    test.beforeAll(async () => { admin = await createUser({ role: "admin" }); });
    test.afterAll(async () => { await deleteUser(admin.id); });
    test("no aparece en producción ni en la puerta (no debe tapar controles de trabajo)", async ({ page }) => {
      await loginStaffUI(page, admin);
      for (const route of ["/admin", "/puerta/noche-de-salsa-y-bachata"]) {
        await page.goto(route);
        await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
        await expect(wa(page)).toHaveCount(0);
      }
    });
  });
});
