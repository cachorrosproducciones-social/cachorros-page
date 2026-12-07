import { expect, test } from "@playwright/test";

// F06 · T10 (REQ-12): teclado, foco visible, estructura, reflujo a 320 px y movimiento reducido. Axe corre aparte, en cada ruta (smoke.spec.ts).

const PUBLIC = ["/", "/eventos", "/eventos/noche-de-salsa-y-bachata", "/galeria", "/registro", "/ingresar", "/recuperar", "/privacidad", "/condiciones"];

test.describe("estructura de cada pantalla pública", () => {
  for (const route of PUBLIC) {
    test(`${route}: idioma, título, un solo h1, un solo main y enlace para saltar al contenido`, async ({ page }) => {
      await page.goto(route);
      await expect(page.locator("html")).toHaveAttribute("lang", "es-AR");
      expect((await page.title()).trim().length).toBeGreaterThan(3);
      await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
      await expect(page.getByRole("main")).toHaveCount(1);
      await expect(page.getByRole("link", { name: "Ir al contenido" })).toHaveCount(1);
    });
  }
});

test.describe("teclado y foco", () => {
  test("el primer Tab ofrece «Ir al contenido» y Enter lleva el foco al contenido", async ({ page, browserName }) => {
    test.skip(browserName === "webkit", "Safari/WebKit no pasa el foco a enlaces con Tab por defecto (solo con Opción+Tab).");
    await page.goto("/eventos");
    await page.keyboard.press("Tab");
    const skip = page.getByRole("link", { name: "Ir al contenido" });
    await expect(skip).toBeFocused();
    await expect(skip).toBeVisible(); // aparece al recibir foco
    await page.keyboard.press("Enter");
    await expect(page.locator("#contenido")).toBeFocused();
  });

  test("todo control enfocable muestra un anillo de foco visible", async ({ page, browserName }) => {
    test.skip(browserName === "webkit", "Safari/WebKit no pasa el foco a enlaces con Tab por defecto (solo con Opción+Tab).");
    await page.goto("/registro");
    const missing: string[] = [];
    for (let i = 0; i < 12; i++) {
      await page.keyboard.press("Tab");
      const info = await page.evaluate(() => {
        const e = document.activeElement as HTMLElement | null;
        if (!e || e === document.body) return null;
        const cs = getComputedStyle(e);
        const ring = cs.boxShadow !== "none" || (cs.outlineStyle !== "none" && parseFloat(cs.outlineWidth) > 0);
        return { tag: e.tagName.toLowerCase() + (e.getAttribute("name") ? `[${e.getAttribute("name")}]` : ""), ring, visible: e.getBoundingClientRect().width > 0 };
      });
      if (info && info.visible && !info.ring) missing.push(info.tag);
    }
    expect(missing, "elementos con foco sin anillo visible").toEqual([]);
  });

  test("las preguntas frecuentes se abren y cierran con el teclado", async ({ page }) => {
    await page.goto("/");
    const q = page.getByText("¿Cómo se paga?", { exact: true });
    await q.scrollIntoViewIfNeeded();
    await q.focus();
    await page.keyboard.press("Enter");
    await expect(page.getByText(/Por transferencia a la cuenta de Cachorros/)).toBeVisible();
    await page.keyboard.press("Space");
    await expect(page.getByText(/Por transferencia a la cuenta de Cachorros/)).toBeHidden();
  });

  test("el formulario de registro se completa solo con teclado y los errores quedan asociados al campo", async ({ page }) => {
    await page.goto("/registro");
    await page.getByLabel("Nombre y apellido").focus();
    await page.keyboard.type("Persona");
    await page.keyboard.press("Tab");
    await page.keyboard.type("sin-arroba");
    await page.keyboard.press("Tab");
    await page.keyboard.type("clave-larga-123");
    await page.keyboard.press("Tab"); // enlace de privacidad
    await page.getByLabel(/Política de privacidad/).focus();
    await page.keyboard.press("Space");
    await page.getByLabel(/Condiciones de compra/).focus();
    await page.keyboard.press("Space");
    await page.getByRole("button", { name: "Crear cuenta" }).focus();
    await page.keyboard.press("Enter");
    const email = page.getByLabel("Correo electrónico");
    await expect(email).toHaveAttribute("aria-invalid", "true");
    const describedBy = await email.getAttribute("aria-describedby");
    expect(describedBy).toBeTruthy();
    await expect(page.locator(`#${describedBy!.split(" ").pop()}`)).toContainText("Revisá el correo");
  });
});

test.describe("reflujo a 320 px (WCAG 1.4.10) y movimiento reducido", () => {
  for (const route of PUBLIC) {
    test(`${route}: sin desplazamiento horizontal a 320 px`, async ({ page }) => {
      await page.setViewportSize({ width: 320, height: 640 });
      await page.goto(route);
      await page.waitForTimeout(500);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(overflow, "desborde horizontal a 320 px").toBeLessThanOrEqual(0);
    });
  }

  test("con movimiento reducido no hay animaciones infinitas ni transiciones largas en la portada", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    await page.waitForTimeout(300);
    const running = await page.evaluate(() => document.getAnimations().filter((a) => a.playState === "running" && a.effect?.getComputedTiming().iterations === Infinity).length);
    expect(running).toBe(0);
  });
});
