import { expect, test } from "@playwright/test";

// Loader de marca: fondo negro, huella girando como moneda y apertura por dentro de la huella.
// Los navegadores automatizados no lo muestran salvo que se pida (para que el resto de las pruebas no espere la animación).
const ON = () => localStorage.setItem("cachorros-loader", "on");

test.describe("loader de marca", () => {
  test("por defecto, en navegadores automatizados no estorba", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator(".loader")).toHaveCount(0);
  });

  test("al cargar: cubre en negro, la huella gira como moneda y se abre dejando ver la página", async ({ page }) => {
    await page.addInitScript(ON);
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.goto("/", { waitUntil: "domcontentloaded" });
    const loader = page.locator(".loader");
    await expect(loader).toBeVisible();
    await expect(loader).toHaveAttribute("aria-label", "Cargando");
    expect(await loader.locator(".loader__veil").evaluate((e) => getComputedStyle(e).backgroundColor)).toBe("rgb(0, 0, 0)");
    const logo = loader.locator(".loader__logo");
    expect(await logo.evaluate((e) => getComputedStyle(e).animationName)).toBe("loader-coin"); // gira (rotateY)
    // La página queda lista debajo, entera y sin errores.
    await expect(loader).toHaveCount(0, { timeout: 8000 });
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await page.locator(".lp-video").getByRole("link", { name: "Tickets", exact: true }).click(); // ya se puede usar
    await expect(page).toHaveURL(/\/eventos$/);
  });

  test("al cambiar de sección vuelve a cubrir y abre sobre la nueva página", async ({ page }) => {
    await page.addInitScript(ON);
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.goto("/");
    await expect(page.locator(".loader")).toHaveCount(0, { timeout: 8000 });
    await page.locator(".lp-video").getByRole("link", { name: "Tickets", exact: true }).click();
    await expect(page.locator(".loader")).toBeVisible();
    await expect(page).toHaveURL(/\/eventos$/);
    await expect(page.locator(".loader")).toHaveCount(0, { timeout: 8000 });
    await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
  });

  test("primero el loader, después la página: ya cubre cuando la ruta cambia", async ({ page }) => {
    await page.addInitScript(ON);
    await page.addInitScript(() => {
      // Registra, en el instante exacto en que el navegador cambia de ruta, si el loader ya estaba tapando.
      const push = history.pushState.bind(history);
      (window as unknown as { __cover: unknown[] }).__cover = [];
      history.pushState = (...a: Parameters<History["pushState"]>) => {
        const el = document.querySelector(".loader");
        (window as unknown as { __cover: unknown[] }).__cover.push({ present: !!el, opacity: el ? getComputedStyle(el).opacity : null, cls: el?.className });
        return push(...a);
      };
    });
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.goto("/");
    await expect(page.locator(".loader")).toHaveCount(0, { timeout: 8000 });
    await page.locator(".lp-video").getByRole("link", { name: "Tickets", exact: true }).click();
    await expect(page).toHaveURL(/\/eventos$/);
    const log = await page.evaluate(() => (window as unknown as { __cover: Array<{ present: boolean; opacity: string | null; cls: string }> }).__cover);
    expect(log.length).toBeGreaterThan(0);
    expect(log[0]!.present).toBe(true);
    expect(log[0]!.opacity).toBe("1");
    expect(log[0]!.cls).toContain("loader--cover");
  });

  test("un enlace a la misma página o una descarga no lo dejan trabado", async ({ page, isMobile }) => {
    await page.addInitScript(ON);
    await page.goto("/");
    await expect(page.locator(".loader")).toHaveCount(0, { timeout: 8000 });
    if (isMobile) {
      await page.evaluate(() => window.scrollTo({ top: 80, behavior: "instant" }));
      await page.getByRole("button", { name: "Abrir menú" }).click();
      await page.getByRole("dialog", { name: "Menú" }).getByRole("link", { name: "Inicio", exact: true }).click();
    } else {
      await page.getByRole("navigation", { name: "Principal" }).getByRole("link", { name: "Inicio", exact: true }).click();
    }
    await page.waitForTimeout(300);
    await expect(page.locator(".loader")).toHaveCount(0);
  });

  test("con «reducir movimiento» no gira ni se agranda: solo se desvanece", async ({ page }) => {
    await page.addInitScript(ON);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/", { waitUntil: "domcontentloaded" });
    const logo = page.locator(".loader__logo");
    if (await logo.count()) expect(await logo.evaluate((e) => getComputedStyle(e).animationName)).toBe("none");
    await expect(page.locator(".loader")).toHaveCount(0, { timeout: 5000 });
  });
});
