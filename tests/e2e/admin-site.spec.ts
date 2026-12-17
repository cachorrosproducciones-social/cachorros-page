import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { adminClient, createUser, deleteUser, type TestUser } from "../helpers/local";
import { loginStaffUI } from "./helpers";

// Panel de administración (F08), parte que CAMBIA los ajustes globales del sitio: contacto y redes, portada, tema e imágenes.
// Corre en su propio proyecto («site-admin»), al final y en serie, porque los ajustes son una sola fila compartida. Deja todo como estaba.
test.describe.configure({ mode: "serial" });

const DEFAULTS = {
  whatsapp_number: "5493547564055", whatsapp_message: "Hola Cachorros, quería hacerles una consulta.", contact_email: null, contact_phone: null, contact_address: null,
  footer_tagline: "Salsa y bachata para encontrarnos en la pista. Córdoba, Argentina.",
  instagram_url: "https://www.instagram.com/cachorros.producciones/", facebook_url: null, tiktok_url: null, youtube_url: null,
  hero_image: "/media/pista-02.jpg", hero_alt: "Pareja bailando en una pista (foto ilustrativa)", hero_title: "Salsa y bachata para encontrarnos en la pista",
  hero_subtitle: "Noches y encuentros de salsa y bachata en el Valle de Paravachasca. Siete años bailando.", theme: "brasa", accent_color: null, accent_opacity: 100,
};

let admin: TestUser;
// El carrusel se deja exactamente como estaba (puede tener imágenes propias cargadas en la base local).
let initialSlides: { position: number; image_path: string; alt: string }[] = [];
// Igual con los ajustes y las fotos de los eventos: se guardan antes y se devuelven tal cual (no se pisan con valores fijos).
let initialSettings: Record<string, unknown> | null = null;
let initialCovers: { id: string; cover_path: string | null; cover_alt: string | null }[] = [];
const startedAt = new Date().toISOString();
test.beforeAll(async () => {
  admin = await createUser({ role: "admin" });
  const db = adminClient();
  initialSlides = (await db.from("hero_slides").select("position, image_path, alt").order("position")).data ?? [];
  initialSettings = (await db.from("site_settings").select(Object.keys(DEFAULTS).join(", ")).eq("id", true).single()).data as Record<string, unknown> | null;
  initialCovers = (await db.from("events").select("id, cover_path, cover_alt")).data ?? [];
});
test.afterAll(async () => {
  const db = adminClient();
  await db.from("site_settings").update(initialSettings ?? DEFAULTS).eq("id", true);
  await db.from("hero_slides").delete().gte("position", 1);
  if (initialSlides.length) await db.from("hero_slides").insert(initialSlides);
  for (const c of initialCovers) await db.from("events").update({ cover_path: c.cover_path, cover_alt: c.cover_alt }).eq("id", c.id);
  // Lo subido en esta corrida: las de la portada («E2E …») y las fotos de evento (su descripción es el título), menos las que ya estaban en uso.
  const kept = new Set([...initialCovers.map((c) => c.cover_path), ...initialSlides.map((s) => s.image_path)]);
  const { data: mine } = await db.from("site_media").select("id, path").gte("created_at", startedAt);
  const { data: e2e } = await db.from("site_media").select("id, path").like("alt", "E2E %");
  const media = [...new Map([...(mine ?? []), ...(e2e ?? [])].map((m) => [m.id, m])).values()].filter((m) => !kept.has(m.path));
  if (media.length) { await db.storage.from("site-media").remove(media.map((m) => m.path)); await db.from("site_media").delete().in("id", media.map((m) => m.id)); }
  await deleteUser(admin.id);
});

const publicPage = async (page: Page, path = "/") => {
  const ctx = await page.context().browser()!.newContext();
  const p = await ctx.newPage();
  await p.goto(path);
  return { p, close: () => ctx.close() };
};

test("contacto y redes: se editan, se validan y el sitio público los refleja al instante", async ({ page }) => {
  await loginStaffUI(page, admin);
  await page.goto("/admin/sitio");

  // validaciones con mensajes claros (nada de javascript:, otros dominios ni números cortos)
  await page.getByLabel("Instagram").fill("javascript:alert(1)");
  await page.getByRole("button", { name: "Guardar cambios" }).click();
  await expect(page.locator('.toast--error').last()).toContainText("Instagram");
  await page.getByLabel("Instagram").fill("https://evil.example/instagram.com/x");
  await page.getByRole("button", { name: "Guardar cambios" }).click();
  await expect(page.locator('.toast--error').last()).toContainText("Instagram");
  await page.getByLabel("Instagram").fill(DEFAULTS.instagram_url);
  await page.getByLabel("Número de WhatsApp").fill("12345");
  await page.getByRole("button", { name: "Guardar cambios" }).click();
  await expect(page.locator('.toast--error').last()).toContainText("WhatsApp");

  // edición válida
  await page.getByLabel("Número de WhatsApp").fill("+54 9 351 555-1234");
  await page.getByLabel("Mensaje inicial").fill("Hola, quiero consultar por la próxima noche");
  await page.getByLabel("Frase del pie de página").fill("Nos encontramos en la pista.");
  await page.getByLabel("Correo de contacto").fill("hola@cachorros.example");
  await page.getByLabel("Teléfono").fill("+54 351 555 0000");
  await page.getByLabel("Dirección o zona").fill("Alta Gracia, Córdoba");
  await page.getByLabel("Facebook").fill("https://www.facebook.com/cachorros.demo");
  await page.getByRole("button", { name: "Guardar cambios" }).click();
  await expect(page.locator(".toast--success").last()).toContainText("Contacto guardado");

  const { p, close } = await publicPage(page);
  const wa = p.getByRole("link", { name: /Escribinos por WhatsApp/ });
  const url = new URL((await wa.getAttribute("href"))!);
  expect(url.pathname).toBe("/5493515551234");
  expect(url.searchParams.get("text")).toBe("Hola, quiero consultar por la próxima noche");
  const footer = p.getByRole("contentinfo");
  await expect(footer.getByText("Nos encontramos en la pista.", { exact: true })).toBeVisible();
  await expect(footer.getByRole("link", { name: /Seguinos en Instagram/ })).toHaveAttribute("href", DEFAULTS.instagram_url);
  await expect(footer.getByRole("link", { name: "hola@cachorros.example" })).toHaveAttribute("href", "mailto:hola@cachorros.example");
  await expect(footer.getByRole("link", { name: "+54 351 555 0000" })).toHaveAttribute("href", "tel:+543515550000");
  await expect(footer.getByText("Alta Gracia, Córdoba")).toBeVisible();
  const fb = footer.getByRole("link", { name: /Facebook/ });
  await expect(fb).toHaveAttribute("target", "_blank");
  expect(await fb.getAttribute("rel")).toContain("noopener");
  await close();

  // vaciar una red la quita del sitio
  await page.getByLabel("Facebook").fill("");
  await page.getByRole("button", { name: "Guardar cambios" }).click();
  await expect(page.locator(".toast--success").last()).toContainText("Contacto guardado");
  const again = await publicPage(page);
  await expect(again.p.getByRole("contentinfo").getByRole("link", { name: /Facebook/ })).toHaveCount(0);
  await again.close();

  // el cambio quedó auditado
  const { count } = await adminClient().from("audit_log").select("id", { count: "exact", head: true }).eq("action", "ajustes_sitio_actualizados").eq("actor", admin.id);
  expect(count).toBeGreaterThanOrEqual(2);
});

test("portada: cambia título y bajada", async ({ page }) => {
  await loginStaffUI(page, admin);
  await page.goto("/admin/sitio/portada");
  await page.getByLabel("Título", { exact: true }).fill("Bachata y salsa toda la noche");
  await page.getByLabel("Bajada").fill("Viernes de pista abierta");
  await page.getByRole("button", { name: "Guardar textos" }).click();
  await expect(page.locator(".toast--success").last()).toContainText("Textos de la portada guardados");

  const { p, close } = await publicPage(page);
  await expect(p.getByRole("heading", { level: 1 })).toHaveText("Bachata y salsa toda la noche");
  await expect(p.getByText("Viernes de pista abierta")).toBeVisible();
  await close();

  // validación: título demasiado corto
  await page.getByLabel("Título", { exact: true }).fill("Hey");
  await page.getByRole("button", { name: "Guardar textos" }).click();
  await expect(page.locator('.toast--error').last()).toContainText("título");
});

test("portada y apariencia: un solo lugar; el selector de color cambia el acento de todo el sitio y avisa si no se lee", async ({ page }) => {
  await loginStaffUI(page, admin);
  // la dirección vieja de Apariencia lleva a la sección fusionada
  await page.goto("/admin/sitio/apariencia");
  await expect(page).toHaveURL(/\/admin\/sitio\/portada/);
  await expect(page.getByRole("heading", { name: "Portada y apariencia" })).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Panel de administración" }).getByRole("link", { name: /^Apariencia$/ })).toHaveCount(0);

  // color libre: código hexadecimal → vista previa, contraste correcto y aplicado en el sitio
  await page.getByLabel("Código del color").fill("#00bcd4");
  await expect(page.getByText(/se lee bien/)).toBeVisible();
  await page.getByRole("button", { name: "Aplicar color" }).click();
  await expect(page.locator('.toast--success').last()).toContainText("Color aplicado");
  const { p, close } = await publicPage(page);
  await expect(p.getByRole("navigation", { name: "Principal" }).getByRole("link", { name: "Tickets" })).toHaveCSS("background-color", "rgb(0, 188, 212)");
  await p.waitForTimeout(900);
  const { violations } = await new AxeBuilder({ page: p }).analyze();
  expect(violations.map((v) => v.id)).toEqual([]);
  await close();

  // un color demasiado oscuro no se puede aplicar
  await page.goto("/admin/sitio/portada");
  await page.getByLabel("Código del color").fill("#1a237e");
  await expect(page.getByRole("alert").filter({ hasText: "Demasiado oscuro" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Aplicar color" })).toBeDisabled();

  // volver al color base
  await page.getByLabel("Código del color").fill("#00bcd4");
  await page.getByRole("button", { name: "Volver al color base" }).click();
  await expect(page.locator('.toast--success').last()).toContainText("Color restablecido");

  // la base rechaza un color que no es #rrggbb
  const { error } = await adminClient().from("site_settings").update({ accent_color: "rosa-furioso" }).eq("id", true);
  expect(error).not.toBeNull();
});
