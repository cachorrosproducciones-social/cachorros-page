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
  // Una sola grilla: cada imagen se edita en una ventana («Editar la imagen N») y «Agregar imagen» es un casillero más.
  const dialog = () => page.getByRole("dialog");
  const edit = async (n: number) => { await page.getByRole("button", { name: `Editar la imagen ${n}` }).click(); await expect(dialog()).toBeVisible(); };
  const start = await slidePaths();
  expect(start.length).toBeGreaterThanOrEqual(1);
  // punto de partida conocido: dos imágenes incluidas en el sitio (afterAll restaura las que hubiera)
  await db.from("hero_slides").delete().gte("position", 1);
  await db.from("hero_slides").insert([{ position: 1, image_path: "/media/pista-02.jpg", alt: "Pareja bailando en una pista (foto ilustrativa)" }, { position: 2, image_path: "/media/pista-01.jpg", alt: "Pareja bailando y sonriendo (foto ilustrativa)" }]);
  await page.reload();
  await page.waitForLoadState("networkidle"); // hidratado: si no, el archivo elegido se pierde

  // rechazos: ejecutable con nombre de imagen, demasiado grande, sin descripción, destino inválido
  // la página es una grilla corta: miniaturas + un casillero para agregar, sin formularios a la vista
  await expect(page.getByRole("list", { name: "Imágenes del carrusel, en orden" }).getByRole("listitem")).toHaveCount(3);
  await expect(page.getByLabel("Descripción de la imagen")).toHaveCount(0);
  await edit(1);
  await dialog().getByLabel("Reemplazar por otra imagen").setInputFiles({ name: "foto.png", mimeType: "image/png", buffer: Buffer.concat([Buffer.from("MZ"), Buffer.alloc(200, 1)]) });
  await dialog().getByLabel("Descripción de la imagen").fill("E2E archivo falso");
  await dialog().getByRole("button", { name: "Reemplazar imagen" }).click();
  await expect(dialog().locator('.alert[role="alert"]')).toContainText("formato");
  await dialog().getByRole("button", { name: "Cancelar" }).click();
  await expect(dialog()).toHaveCount(0);
  const big = await page.request.post("/api/admin/imagen", { multipart: { alt: "E2E enorme", target: "slide:1", file: { name: "g.png", mimeType: "image/png", buffer: Buffer.alloc(6 * 1024 * 1024, 7) } } });
  expect([413, 415]).toContain(big.status());
  expect((await page.request.post("/api/admin/imagen", { multipart: { alt: "", target: "hero", file: { name: "g.png", mimeType: "image/png", buffer: gradientPng(40, 40) } } })).status()).toBe(400);
  for (const target of ["otro", "slide:4", "slide:0"]) {
    expect((await page.request.post("/api/admin/imagen", { multipart: { alt: "E2E sin destino", target, file: { name: "g.png", mimeType: "image/png", buffer: gradientPng(40, 40) } } })).status()).toBe(400);
  }
  expect(await slidePaths()).toEqual(["/media/pista-02.jpg", "/media/pista-01.jpg"]); // nada se aplicó
  expect(await library()).toHaveLength(0);

  // reemplazar la primera
  await edit(1);
  await dialog().getByLabel("Reemplazar por otra imagen").setInputFiles({ name: "portada nueva.png", mimeType: "image/png", buffer: gradientPng(1200, 700) });
  await expect(dialog().getByAltText("Vista previa de la imagen nueva")).toBeVisible();
  await dialog().getByLabel("Descripción de la imagen").fill("E2E degradé uno");
  await dialog().getByRole("button", { name: "Reemplazar imagen" }).click();
  await expect(page.locator('.alert[role="status"]')).toContainText("Imagen reemplazada");
  const A = (await slidePaths())[0]!;
  expect(A).toMatch(/^uploads\/[0-9a-f-]{36}\.png$/); // el nombre original nunca se usa
  const pub = await publicPage(page);
  const first = pub.p.locator(".lp-hero__slide img").first();
  await expect(first).toHaveAttribute("src", new RegExp(A.replace(".", "\\.")));
  await pub.p.waitForLoadState("networkidle");
  expect(await first.evaluate((i: HTMLImageElement) => i.naturalWidth)).toBeGreaterThan(0); // carga de verdad (CSP incluida)
  await expect(pub.p.locator(".lp-hero__dot")).toHaveCount(2);
  await pub.close();

  // reemplazarla otra vez: la anterior se borra (no se acumulan)
  await page.reload();
  await page.waitForLoadState("networkidle"); // hidratado: si no, el archivo elegido se pierde
  await edit(1);
  await dialog().getByLabel("Reemplazar por otra imagen").setInputFiles({ name: "otra.png", mimeType: "image/png", buffer: gradientPng(1300, 700) });
  await dialog().getByLabel("Descripción de la imagen").fill("E2E degradé dos");
  await dialog().getByRole("button", { name: "Reemplazar imagen" }).click();
  await expect(page.locator('.alert[role="status"]')).toContainText("Imagen reemplazada");
  const B = (await slidePaths())[0]!;
  expect(B).not.toBe(A);
  expect((await library()).map((r) => r.path)).toEqual([B]);
  await expect.poll(async () => (await page.request.get(urlOf(A))).status()).toBeGreaterThanOrEqual(400);

  // agregar la tercera: ya no se ofrece una cuarta
  await page.reload();
  await page.waitForLoadState("networkidle"); // hidratado: si no, el archivo elegido se pierde
  await page.getByRole("button", { name: /^Agregar imagen/ }).click();
  await expect(dialog().getByRole("heading", { name: "Agregar imagen 3" })).toBeVisible();
  await dialog().getByLabel("Subir imagen").setInputFiles({ name: "tercera.png", mimeType: "image/png", buffer: gradientPng(1250, 700) });
  // la descripción es opcional: sin escribirla se agrega igual, con la genérica
  await expect(dialog().getByLabel("Descripción de la imagen (opcional)")).toHaveValue("");
  await dialog().getByRole("button", { name: "Agregar imagen" }).click();
  await expect(page.locator('.alert[role="status"]')).toContainText("Imagen agregada");
  const D = (await slidePaths())[2]!;
  expect(D).toMatch(/^uploads\//);
  expect((await db.from("hero_slides").select("alt").eq("position", 3).single()).data!.alt).toBe("Foto de la portada de Cachorros Producciones");
  await expect(page.getByRole("listitem", { name: "Imagen 3" })).toContainText("Sin descripción");
  await page.reload();
  await page.waitForLoadState("networkidle"); // hidratado: si no, el archivo elegido se pierde
  await expect(page.getByText("Ya están las 3 imágenes")).toBeVisible();
  await expect(page.getByRole("button", { name: /^Agregar imagen/ })).toHaveCount(0);
  expect((await page.request.post("/api/admin/imagen", { multipart: { alt: "E2E cuarta", target: "slide:4", file: { name: "g.png", mimeType: "image/png", buffer: gradientPng(40, 40) } } })).status()).toBe(400);

  // ordenar: la tercera pasa a segunda
  await page.getByRole("button", { name: "Mover la imagen 3 antes" }).click();
  await expect.poll(slidePaths).toEqual([B, D, "/media/pista-01.jpg"]);

  // quitar (con confirmación): se corre la siguiente y el archivo se borra
  await page.reload();
  await page.waitForLoadState("networkidle"); // hidratado: si no, el archivo elegido se pierde
  await page.getByRole("button", { name: "Quitar la imagen 2" }).click();
  await page.getByRole("dialog", { name: "¿Quitar la imagen 2?" }).getByRole("button", { name: "Quitar la imagen 2" }).click();
  await expect.poll(slidePaths).toEqual([B, "/media/pista-01.jpg"]);
  await expect.poll(async () => (await page.request.get(urlOf(D))).status()).toBeGreaterThanOrEqual(400);

  // corregir solo la descripción
  await page.reload();
  await page.waitForLoadState("networkidle"); // hidratado: si no, el archivo elegido se pierde
  await edit(1);
  await dialog().getByLabel("Descripción de la imagen").fill("E2E descripción corregida");
  await dialog().getByRole("button", { name: "Guardar descripción" }).click();
  await expect(page.locator('.alert[role="status"]')).toContainText("Descripción guardada");
  expect((await db.from("hero_slides").select("alt, image_path").eq("position", 1).single()).data).toMatchObject({ alt: "E2E descripción corregida", image_path: B });

  // sitio público: dos fotos en loop continuo, sin pausa; indicador chico abajo que también lleva a cada foto; contenido centrado
  const live = await publicPage(page);
  await expect(live.p.getByRole("list", { name: "Fotos de la portada" }).getByRole("button")).toHaveCount(2);
  await expect(live.p.locator("section.lp-hero").getByRole("button", { name: /Pausar|Reproducir/ })).toHaveCount(0); // el héroe no tiene pausa (la tira de sponsors sí)
  await live.p.getByRole("button", { name: "Ver la foto 2 de 2" }).click();
  await expect(live.p.locator(".lp-hero__slide").nth(1)).toHaveAttribute("data-active", "true");
  await live.p.mouse.click(5, 5); // el clic con el mouse no frena el loop; después de la última vuelve a la primera
  await expect(live.p.locator(".lp-hero__slide").nth(0)).toHaveAttribute("data-active", "true", { timeout: 10_000 });
  const heroBox = (await live.p.locator(".lp-hero").boundingBox())!;
  for (const sel of [".lp-hero h1", ".lp-seal", ".lp-hero__actions", ".lp-hero__dots"]) {
    const b = (await live.p.locator(sel).first().boundingBox())!;
    expect(Math.abs(b.x + b.width / 2 - (heroBox.x + heroBox.width / 2)), sel).toBeLessThan(24); // centrado
  }
  const dots = (await live.p.locator(".lp-hero__dots").boundingBox())!;
  expect(dots.y).toBeGreaterThan(heroBox.y + heroBox.height * 0.6); // abajo
  await live.close();

  // foto de un evento: también se reemplaza en su editor
  const { data: ev } = await db.from("events").select("id, code, slug").eq("slug", "fusion-de-fin-de-ano").single();
  await page.goto(`/admin/eventos/${ev!.code}`);
  await page.getByLabel(/Reemplazar por otra imagen|Subir imagen/).setInputFiles({ name: "evento.png", mimeType: "image/png", buffer: gradientPng(1100, 700) });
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
  await page.getByRole("button", { name: "Reemplazar imagen" }).click();
  await expect(page.locator('.alert[role="status"]')).toContainText("Imagen reemplazada");
  expect((await db.from("events").select("cover_path").eq("id", ev!.id).single()).data!.cover_path).not.toBe(C);
  await expect.poll(async () => (await page.request.get(urlOf(C))).status()).toBeGreaterThanOrEqual(400);
  expect((await slidePaths())[0]).toBe(B);
  expect((await page.request.get(urlOf(B))).status()).toBe(200);
  // nunca más de una por lugar: la de la portada (descripción «E2E …») y, del evento, solo la actual (su descripción es el título)
  expect(await library()).toHaveLength(1);
  const cover = (await db.from("events").select("cover_path").eq("id", ev!.id).single()).data!.cover_path!;
  expect(((await db.from("site_media").select("path").in("path", [C, cover])).data ?? []).map((r) => r.path)).toEqual([cover]);
});
