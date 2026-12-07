import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { adminClient, createUser, deleteUser, type TestUser } from "../helpers/local";
import { gradientPng } from "../helpers/png";
import { loginStaffUI } from "./helpers";

// Panel de administración (F08), parte que CAMBIA los ajustes globales del sitio: contacto y redes, portada, tema e imágenes.
// Corre en su propio proyecto («site-admin»), al final y en serie, porque los ajustes son una sola fila compartida. Deja todo como estaba.
test.describe.configure({ mode: "serial" });

const DEFAULTS = {
  whatsapp_number: "5493547564055", whatsapp_message: "Hola Cachorros, quería hacerles una consulta.", contact_email: null, contact_phone: null, contact_address: null,
  instagram_url: "https://www.instagram.com/cachorros.producciones/", facebook_url: null, tiktok_url: null, youtube_url: null,
  hero_image: "/media/pista-02.jpg", hero_alt: "Pareja bailando en una pista (foto ilustrativa)", hero_title: "Salsa y bachata para encontrarnos en la pista",
  hero_subtitle: "Noches y encuentros de salsa y bachata en el Valle de Paravachasca. Siete años bailando.", theme: "brasa",
};

let admin: TestUser;
// El carrusel se deja exactamente como estaba (puede tener imágenes propias cargadas en la base local).
let initialSlides: { position: number; image_path: string; alt: string }[] = [];
test.beforeAll(async () => {
  admin = await createUser({ role: "admin" });
  initialSlides = (await adminClient().from("hero_slides").select("position, image_path, alt").order("position")).data ?? [];
});
test.afterAll(async () => {
  const db = adminClient();
  await db.from("site_settings").update(DEFAULTS).eq("id", true);
  await db.from("hero_slides").delete().gte("position", 1);
  if (initialSlides.length) await db.from("hero_slides").insert(initialSlides);
  await db.from("events").update({ cover_path: null, cover_alt: null }).like("cover_path", "uploads/%");
  const { data: media } = await db.from("site_media").select("id, path").like("alt", "E2E %");
  if (media?.length) { await db.storage.from("site-media").remove(media.map((m) => m.path)); await db.from("site_media").delete().in("id", media.map((m) => m.id)); }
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
  await expect(page.locator('.alert[role="alert"]')).toContainText("Instagram");
  await page.getByLabel("Instagram").fill("https://evil.example/instagram.com/x");
  await page.getByRole("button", { name: "Guardar cambios" }).click();
  await expect(page.locator('.alert[role="alert"]')).toContainText("Instagram");
  await page.getByLabel("Instagram").fill(DEFAULTS.instagram_url);
  await page.getByLabel("Número de WhatsApp").fill("12345");
  await page.getByRole("button", { name: "Guardar cambios" }).click();
  await expect(page.locator('.alert[role="alert"]')).toContainText("WhatsApp");

  // edición válida
  await page.getByLabel("Número de WhatsApp").fill("+54 9 351 555-1234");
  await page.getByLabel("Mensaje inicial").fill("Hola, quiero consultar por la próxima noche");
  await page.getByLabel("Correo de contacto").fill("hola@cachorros.example");
  await page.getByLabel("Teléfono").fill("+54 351 555 0000");
  await page.getByLabel("Dirección o zona").fill("Alta Gracia, Córdoba");
  await page.getByLabel("Facebook").fill("https://www.facebook.com/cachorros.demo");
  await page.getByRole("button", { name: "Guardar cambios" }).click();
  await expect(page.getByRole("status")).toContainText("Guardado");

  const { p, close } = await publicPage(page);
  const wa = p.getByRole("link", { name: /Escribinos por WhatsApp/ });
  const url = new URL((await wa.getAttribute("href"))!);
  expect(url.pathname).toBe("/5493515551234");
  expect(url.searchParams.get("text")).toBe("Hola, quiero consultar por la próxima noche");
  const footer = p.getByRole("contentinfo");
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
  await expect(page.getByRole("status")).toContainText("Guardado");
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
  await expect(page.getByRole("status")).toContainText("Guardado");

  const { p, close } = await publicPage(page);
  await expect(p.getByRole("heading", { level: 1 })).toHaveText("Bachata y salsa toda la noche");
  await expect(p.getByText("Viernes de pista abierta")).toBeVisible();
  await close();

  // validación: título demasiado corto
  await page.getByLabel("Título", { exact: true }).fill("Hey");
  await page.getByRole("button", { name: "Guardar textos" }).click();
  await expect(page.locator('.alert[role="alert"]')).toContainText("título");
});

test("apariencia: cada tema cambia el acento de todo el sitio y cumple accesibilidad", async ({ page }) => {
  await loginStaffUI(page, admin);
  const EXPECT: Record<string, string> = { bachata: "rgb(255, 77, 148)", fusion: "rgb(155, 123, 255)", dorado: "rgb(255, 194, 51)", clasico: "rgb(244, 244, 244)", brasa: "rgb(255, 91, 46)" };
  for (const [id, rgb] of Object.entries(EXPECT)) {
    await page.goto("/admin/sitio/apariencia");
    const label = { fusion: /Fusión/, clasico: /Clásico/ }[id] ?? new RegExp(id, "i");
    await page.getByRole("radio", { name: label }).check();
    await page.getByRole("button", { name: "Aplicar tema" }).click();
    await expect(page.getByRole("status")).toContainText("aplicado");
    const { p, close } = await publicPage(page);
    await expect(p.locator("html")).toHaveAttribute("data-theme", id);
    await expect(p.getByRole("link", { name: "Sacá tu entrada" }).first()).toHaveCSS("background-color", rgb);
    if (id === "dorado" || id === "clasico" || id === "bachata") {
      await p.waitForTimeout(900);
      const { violations } = await new AxeBuilder({ page: p }).analyze();
      expect(violations.map((v) => `${id}: ${v.id}`)).toEqual([]);
    }
    await close();
  }
  // un tema inexistente no se acepta ni por la base
  const { error } = await adminClient().from("site_settings").update({ theme: "rosa-furioso" }).eq("id", true);
  expect(error).not.toBeNull();
});

test("portada en carrusel: hasta 3 imágenes que se reemplazan, agregan, ordenan y quitan; la anterior se borra", async ({ page }) => {
  await loginStaffUI(page, admin);
  await page.goto("/admin/sitio/portada");
  // no hay sección «Imágenes» ni biblioteca
  await expect(page.getByRole("navigation", { name: "Panel de administración" }).getByRole("link", { name: "Imágenes" })).toHaveCount(0);
  expect((await page.goto("/admin/sitio/medios"))?.status()).toBe(404);
  await page.goto("/admin/sitio/portada");
  const supa = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "http://127.0.0.1:59321";
  const urlOf = (p: string) => `${supa}/storage/v1/object/public/site-media/${p}`;
  const db = adminClient();
  const slidePaths = async () => ((await db.from("hero_slides").select("image_path").order("position")).data ?? []).map((r) => r.image_path);
  const library = async () => (await db.from("site_media").select("path").like("alt", "E2E %")).data ?? [];
  const card = (name: string) => page.getByRole("form", { name, exact: true });
  const start = await slidePaths();
  expect(start.length).toBeGreaterThanOrEqual(1);
  // punto de partida conocido: dos imágenes incluidas en el sitio (afterAll restaura las que hubiera)
  await db.from("hero_slides").delete().gte("position", 1);
  await db.from("hero_slides").insert([{ position: 1, image_path: "/media/pista-02.jpg", alt: "Pareja bailando en una pista (foto ilustrativa)" }, { position: 2, image_path: "/media/pista-01.jpg", alt: "Pareja bailando y sonriendo (foto ilustrativa)" }]);
  await page.reload();
  await page.waitForLoadState("networkidle"); // hidratado: si no, el archivo elegido se pierde

  // rechazos: ejecutable con nombre de imagen, demasiado grande, sin descripción, destino inválido
  await card("Imagen 1").getByLabel("Reemplazar por otra imagen").setInputFiles({ name: "foto.png", mimeType: "image/png", buffer: Buffer.concat([Buffer.from("MZ"), Buffer.alloc(200, 1)]) });
  await card("Imagen 1").getByLabel("Descripción de la imagen").fill("E2E archivo falso");
  await card("Imagen 1").getByRole("button", { name: "Reemplazar imagen" }).click();
  await expect(card("Imagen 1").locator('.alert[role="alert"]')).toContainText("formato");
  const big = await page.request.post("/api/admin/imagen", { multipart: { alt: "E2E enorme", target: "slide:1", file: { name: "g.png", mimeType: "image/png", buffer: Buffer.alloc(6 * 1024 * 1024, 7) } } });
  expect([413, 415]).toContain(big.status());
  expect((await page.request.post("/api/admin/imagen", { multipart: { alt: "", target: "slide:1", file: { name: "g.png", mimeType: "image/png", buffer: gradientPng(40, 40) } } })).status()).toBe(400);
  for (const target of ["otro", "slide:4", "slide:0"]) {
    expect((await page.request.post("/api/admin/imagen", { multipart: { alt: "E2E sin destino", target, file: { name: "g.png", mimeType: "image/png", buffer: gradientPng(40, 40) } } })).status()).toBe(400);
  }
  expect(await slidePaths()).toEqual(["/media/pista-02.jpg", "/media/pista-01.jpg"]); // nada se aplicó
  expect(await library()).toHaveLength(0);

  // reemplazar la primera
  await card("Imagen 1").getByLabel("Reemplazar por otra imagen").setInputFiles({ name: "portada nueva.png", mimeType: "image/png", buffer: gradientPng(1200, 700) });
  await expect(card("Imagen 1").getByAltText("Vista previa de la imagen nueva")).toBeVisible();
  await card("Imagen 1").getByLabel("Descripción de la imagen").fill("E2E degradé uno");
  await card("Imagen 1").getByRole("button", { name: "Reemplazar imagen" }).click();
  await expect(page.locator('.alert[role="status"]')).toContainText("Imagen reemplazada");
  const A = (await slidePaths())[0]!;
  expect(A).toMatch(/^uploads\/[0-9a-f-]{36}\.png$/); // el nombre original nunca se usa
  const pub = await publicPage(page);
  const first = pub.p.locator(".lp-hero__slide img").first();
  await expect(first).toHaveAttribute("src", new RegExp(A.replace(".", "\\.")));
  await pub.p.waitForLoadState("networkidle");
  expect(await first.evaluate((i: HTMLImageElement) => i.naturalWidth)).toBeGreaterThan(0); // carga de verdad (CSP incluida)
  await expect(pub.p.locator(".lp-hero__bar")).toHaveCount(2);
  await pub.close();

  // reemplazarla otra vez: la anterior se borra (no se acumulan)
  await page.reload();
  await page.waitForLoadState("networkidle"); // hidratado: si no, el archivo elegido se pierde
  await card("Imagen 1").getByLabel("Reemplazar por otra imagen").setInputFiles({ name: "otra.png", mimeType: "image/png", buffer: gradientPng(1300, 700) });
  await card("Imagen 1").getByLabel("Descripción de la imagen").fill("E2E degradé dos");
  await card("Imagen 1").getByRole("button", { name: "Reemplazar imagen" }).click();
  await expect(page.locator('.alert[role="status"]')).toContainText("Imagen reemplazada");
  const B = (await slidePaths())[0]!;
  expect(B).not.toBe(A);
  expect((await library()).map((r) => r.path)).toEqual([B]);
  await expect.poll(async () => (await page.request.get(urlOf(A))).status()).toBeGreaterThanOrEqual(400);

  // agregar la tercera: ya no se ofrece una cuarta
  await page.reload();
  await page.waitForLoadState("networkidle"); // hidratado: si no, el archivo elegido se pierde
  await card("Agregar imagen 3").getByLabel("Subir imagen").setInputFiles({ name: "tercera.png", mimeType: "image/png", buffer: gradientPng(1250, 700) });
  await card("Agregar imagen 3").getByLabel("Descripción de la imagen").fill("E2E tercera");
  await card("Agregar imagen 3").getByRole("button", { name: "Agregar imagen" }).click();
  await expect(page.locator('.alert[role="status"]')).toContainText("Imagen agregada");
  const D = (await slidePaths())[2]!;
  expect(D).toMatch(/^uploads\//);
  await page.reload();
  await page.waitForLoadState("networkidle"); // hidratado: si no, el archivo elegido se pierde
  await expect(page.getByText("Ya están las 3 imágenes")).toBeVisible();
  expect((await page.request.post("/api/admin/imagen", { multipart: { alt: "E2E cuarta", target: "slide:4", file: { name: "g.png", mimeType: "image/png", buffer: gradientPng(40, 40) } } })).status()).toBe(400);

  // ordenar: la tercera pasa a segunda
  await page.getByRole("button", { name: "Mover la imagen 3 antes" }).click();
  await expect.poll(slidePaths).toEqual([B, D, "/media/pista-01.jpg"]);

  // quitar (con confirmación): se corre la siguiente y el archivo se borra
  await page.reload();
  await page.waitForLoadState("networkidle"); // hidratado: si no, el archivo elegido se pierde
  await card("Imagen 2").getByRole("button", { name: "Quitar" }).click();
  await card("Imagen 2").getByRole("button", { name: "Sí, quitar la imagen 2" }).click();
  await expect.poll(slidePaths).toEqual([B, "/media/pista-01.jpg"]);
  await expect.poll(async () => (await page.request.get(urlOf(D))).status()).toBeGreaterThanOrEqual(400);

  // corregir solo la descripción
  await page.reload();
  await page.waitForLoadState("networkidle"); // hidratado: si no, el archivo elegido se pierde
  await card("Imagen 1").getByLabel("Descripción de la imagen").fill("E2E descripción corregida");
  await card("Imagen 1").getByRole("button", { name: "Guardar descripción" }).click();
  await expect(page.locator('.alert[role="status"]')).toContainText("Descripción guardada");
  expect((await db.from("hero_slides").select("alt, image_path").eq("position", 1).single()).data).toMatchObject({ alt: "E2E descripción corregida", image_path: B });

  // sitio público: dos fotos, segmentos de progreso y pausa accesible
  const live = await publicPage(page);
  await expect(live.p.locator(".lp-hero__bar")).toHaveCount(2);
  const pause = live.p.getByRole("button", { name: "Pausar las fotos" });
  await pause.click();
  await expect(live.p.getByRole("button", { name: "Reproducir las fotos" })).toHaveAttribute("aria-pressed", "true");
  await live.p.getByRole("button", { name: "Ver la foto 2 de 2" }).click();
  await expect(live.p.locator(".lp-hero__slide").nth(1)).toHaveAttribute("data-active", "true");
  await live.close();

  // foto de un evento: también se reemplaza en su editor
  const { data: ev } = await db.from("events").select("id, slug").eq("slug", "fusion-de-fin-de-ano").single();
  await page.goto(`/admin/eventos/${ev!.id}`);
  await page.getByLabel(/Reemplazar por otra imagen|Subir imagen/).setInputFiles({ name: "evento.png", mimeType: "image/png", buffer: gradientPng(1100, 700) });
  await page.getByLabel("Descripción de la imagen").fill("E2E foto del evento");
  await page.getByRole("button", { name: /Reemplazar imagen|Agregar imagen/ }).click();
  await expect(page.locator('.alert[role="status"]')).toContainText(/Imagen (reemplazada|agregada)/);
  const C = (await db.from("events").select("cover_path").eq("id", ev!.id).single()).data!.cover_path!;
  expect(C).toMatch(/^uploads\//);
  const evp = await publicPage(page, `/eventos/${ev!.slug}`);
  await expect(evp.p.locator(".cover img")).toHaveAttribute("src", new RegExp(C.replace(".", "\\.")));
  await evp.close();
  await page.reload();
  await page.waitForLoadState("networkidle"); // hidratado: si no, el archivo elegido se pierde
  await page.getByLabel("Reemplazar por otra imagen").setInputFiles({ name: "evento2.png", mimeType: "image/png", buffer: gradientPng(1150, 700) });
  await page.getByLabel("Descripción de la imagen").fill("E2E foto del evento dos");
  await page.getByRole("button", { name: "Reemplazar imagen" }).click();
  await expect(page.locator('.alert[role="status"]')).toContainText("Imagen reemplazada");
  expect((await db.from("events").select("cover_path").eq("id", ev!.id).single()).data!.cover_path).not.toBe(C);
  await expect.poll(async () => (await page.request.get(urlOf(C))).status()).toBeGreaterThanOrEqual(400);
  expect((await slidePaths())[0]).toBe(B);
  expect((await page.request.get(urlOf(B))).status()).toBe(200);
  expect(await library()).toHaveLength(2); // la de la portada y la actual del evento: nunca más de una por lugar
});
