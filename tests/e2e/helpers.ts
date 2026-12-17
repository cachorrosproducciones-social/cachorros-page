import AxeBuilder from "@axe-core/playwright";
import { expect, type Page } from "@playwright/test";
import type { TestUser } from "../helpers/local";

/** Ingresa por la interfaz (sin atajos): ejercita el formulario, el cliente de Auth y las cookies. */
export async function loginUI(page: Page, user: TestUser, next?: string) {
  const url = next ? `/ingresar?next=${encodeURIComponent(next)}` : "/ingresar";
  // Firefox puede abortar un goto si todavía hay una navegación anterior en curso (router.refresh / redirect): se reintenta una vez.
  await page.goto(url).catch(async (e: Error) => { if (!/NS_BINDING_ABORTED|ERR_ABORTED/.test(e.message)) throw e; await page.goto(url); });
  await page.getByLabel("Correo electrónico").fill(user.email);
  await page.getByLabel("Contraseña").fill(user.password);
  await page.getByRole("button", { name: "Ingresar" }).click();
  await page.waitForURL((u) => !u.pathname.startsWith("/ingresar"), { timeout: 15000 });
}

/** Ingresa por la PUERTA DEL PERSONAL (/admin/ingresar): solo cuentas con rol de personal. Las de comprador usan loginUI. */
export async function loginStaffUI(page: Page, user: TestUser, next?: string) {
  const url = next ? `/admin/ingresar?next=${encodeURIComponent(next)}` : "/admin/ingresar";
  await page.goto(url).catch(async (e: Error) => { if (!/NS_BINDING_ABORTED|ERR_ABORTED/.test(e.message)) throw e; await page.goto(url); });
  await page.getByLabel("Correo electrónico").fill(user.email);
  await page.getByLabel("Contraseña").fill(user.password);
  await page.getByRole("button", { name: "Ingresar al panel" }).click();
  await page.waitForURL((u) => !u.pathname.startsWith("/admin/ingresar"), { timeout: 15000 });
}

/** Comprobaciones comunes de una pantalla: consola limpia, sin solicitudes fallidas, sin desborde, axe sin violaciones. */
export async function expectHealthyPage(page: Page, route: string) {
  const errors: string[] = [];
  const failed: string[] = [];
  const onConsole = (m: { type(): string; text(): string }) => { if (m.type() === "error") errors.push(m.text()); };
  page.on("console", onConsole);
  page.on("pageerror", (e) => errors.push(e.message));
  // Los prefetch de <Link> (_rsc) se abortan al navegar: no son fallos de la página.
  page.on("requestfailed", (r) => { if (!r.url().includes("_rsc=")) failed.push(`${r.method()} ${r.url()}`); });
  page.on("response", (r) => { if (r.status() >= 400 && !r.url().endsWith("/favicon.ico")) failed.push(`${r.status()} ${r.url()}`); });

  await page.goto(route);
  await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
  expect(errors, "errores de consola").toEqual([]);
  expect(failed, "solicitudes fallidas").toEqual([]);

  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow, "desborde horizontal").toBeLessThanOrEqual(0);

  // Axe mide contraste: hay que esperar a que terminen los fundidos de entrada. Se ignoran las infinitas (la cinta) y las ligadas al
  // scroll (ScrollTimeline/ViewTimeline: siguen la posición de la página y por definición nunca «terminan», p. ej. la salida del héroe).
  await page.evaluate(() => Promise.all(document.getAnimations()
    .filter((a) => a.effect?.getComputedTiming().iterations !== Infinity && (!a.timeline || a.timeline instanceof DocumentTimeline))
    .map((a) => a.finished.catch(() => undefined))));
  await page.waitForTimeout(700); // Motion anima con JS (no con WAAPI): se espera a que el fundido de entrada (≤ 0,7 s) termine
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.map((v) => `${v.id}: ${v.help}`)).toEqual([]);
}

/** En el teléfono las opciones del panel están dentro del menú hamburguesa; en escritorio ya están a la vista. */
export async function openPanelMenu(page: Page) {
  const toggle = page.getByRole("button", { name: /^Menú/ });
  if ((page.viewportSize()?.width ?? 1280) >= 900) return; // por ancho y no por visibilidad: no depende de que la página ya haya pintado
  await expect(async () => {
    if (!(await page.getByRole("dialog", { name: "Menú del panel" }).isVisible())) await toggle.click();
    await expect(page.getByRole("dialog", { name: "Menú del panel" })).toBeVisible({ timeout: 1000 });
  }).toPass();
}

/** «Mi cuenta»: el correo y las acciones (celular, contraseña, cerrar sesión) están en el menú «Opciones». */
export async function openAccountMenu(page: Page) {
  await page.getByRole("button", { name: "Opciones" }).click();
}
