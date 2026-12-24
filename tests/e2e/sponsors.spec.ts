import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { adminClient, createUser, deleteUser, type TestUser } from "../helpers/local";
import { gradientPng } from "../helpers/png";
import { loginStaffUI } from "./helpers";

// Sponsors: alta, edición, orden y baja desde /admin/sponsors, y la tira «Nos acompañan» de la portada.
// Cambia lo que muestra la portada: corre en el proyecto «site-admin» (en serie, al final). Deja los sponsors como estaban.
test.describe.configure({ mode: "serial" });

type Row = { id: string; position: number; image_path: string | null; name: string | null; show_name: boolean; url: string | null };
let admin: TestUser;
let initial: Row[] = [];
const startedAt = new Date().toISOString();
const db = () => adminClient();
const rows = async () => ((await db().from("sponsors").select("id, position, image_path, name, show_name, url").order("position")).data ?? []) as Row[];

test.beforeAll(async () => {
  admin = await createUser({ role: "admin" });
  initial = await rows();
  await db().from("sponsors").delete().gte("position", 1); // punto de partida conocido: sin sponsors
});
test.afterAll(async () => {
  await db().from("sponsors").delete().gte("position", 1);
  if (initial.length) await db().from("sponsors").insert(initial);
  const kept = new Set(initial.map((r) => r.image_path));
  const { data: mine } = await db().from("site_media").select("id, path").gte("created_at", startedAt);
  const media = (mine ?? []).filter((m) => !kept.has(m.path));
  if (media.length) { await db().storage.from("site-media").remove(media.map((m) => m.path)); await db().from("site_media").delete().in("id", media.map((m) => m.id)); }
  await deleteUser(admin.id);
});

const publicHome = async (page: Page, opts: { reducedMotion?: "reduce" | "no-preference"; width?: number } = {}) => {
  const ctx = await page.context().browser()!.newContext({ reducedMotion: opts.reducedMotion ?? "no-preference", viewport: { width: opts.width ?? 1280, height: 900 } });
  const p = await ctx.newPage();
  await p.goto("/");
  return { p, close: () => ctx.close() };
};

test("sponsors: logo o nombre (al menos uno), enlace opcional, y la tira de la portada", async ({ page }) => {
  await loginStaffUI(page, admin);
  await page.goto("/admin/sponsors");
  await expect(page.getByRole("link", { name: "Sponsors" })).toHaveAttribute("aria-current", "page");
  await page.waitForLoadState("networkidle");
  const dialog = () => page.getByRole("dialog");

  // sin sponsors, la portada no muestra la banda. beforeAll los borró directo en la base: la caché de la portada puede
  // mostrar los anteriores hasta 30 s (solo el panel la refresca al instante), así que se reintenta hasta que venza.
  test.setTimeout(120_000);
  {
    const { p, close } = await publicHome(page);
    await expect(async () => {
      await p.reload();
      await expect(p.getByRole("heading", { name: "Nos acompañan" })).toHaveCount(0, { timeout: 1000 });
    }).toPass({ timeout: 45_000, intervals: [2000] });
    await close();
  }

  // sin logo ni nombre no se guarda, y el enlace se valida
  await page.getByRole("button", { name: /^Agregar sponsor/ }).click();
  await expect(dialog()).toBeVisible();
  await dialog().getByLabel("Enlace (opcional)").fill("javascript:alert(1)");
  await dialog().getByRole("button", { name: "Agregar sponsor" }).click();
  await expect(dialog()).toContainText("un logo o un nombre");
  await expect(dialog()).toContainText("página web");
  expect(await rows()).toHaveLength(0);

  // alta completa: nombre visible y enlace sin esquema (se completa con https://)
  await dialog().getByLabel("Logo (opcional si cargás el nombre)").setInputFiles({ name: "bodega.png", mimeType: "image/png", buffer: gradientPng(600, 300) });
  await expect(dialog().getByAltText("Vista previa del logo nuevo")).toBeVisible();
  await dialog().getByLabel("Nombre (opcional si cargás el logo)").fill("E2E Bodega");
  await dialog().getByLabel("Enlace (opcional)").fill("instagram.com/e2e.bodega");
  await dialog().getByRole("button", { name: "Agregar sponsor" }).click();
  await expect(page.locator('.toast--success').last()).toContainText("Sponsor agregado");
  let list = await rows();
  expect(list).toHaveLength(1);
  expect(list[0]).toMatchObject({ position: 1, name: "E2E Bodega", show_name: true, url: "https://instagram.com/e2e.bodega" });
  expect(list[0]!.image_path).toMatch(/^uploads\/[0-9a-f-]{36}\.png$/);

  // alta mínima: solo el logo (el nombre puede venir en la imagen)
  await page.getByRole("button", { name: /^Agregar sponsor/ }).click();
  await dialog().getByLabel("Logo (opcional si cargás el nombre)").setInputFiles({ name: "logo.png", mimeType: "image/png", buffer: gradientPng(400, 400) });
  await dialog().getByRole("button", { name: "Agregar sponsor" }).click();
  await expect(page.locator('.toast--success').last()).toContainText("Sponsor agregado");
  list = await rows();
  expect(list.map((r) => [r.position, r.name, r.url])).toEqual([[1, "E2E Bodega", "https://instagram.com/e2e.bodega"], [2, null, null]]);

  // alta solo con el nombre (sin logo): se muestra como marca escrita
  await page.getByRole("button", { name: /^Agregar sponsor/ }).click();
  await dialog().getByLabel("Nombre (opcional si cargás el logo)").fill("E2E Solo Nombre");
  await expect(dialog().locator(".sp-preview__word")).toHaveText("E2E Solo Nombre");
  await dialog().getByLabel("Enlace (opcional)").fill("https://solonombre.example.com");
  await dialog().getByRole("button", { name: "Agregar sponsor" }).click();
  await expect(page.locator('.toast--success').last()).toContainText("Sponsor agregado");
  list = await rows();
  expect(list[2]).toMatchObject({ position: 3, name: "E2E Solo Nombre", image_path: null, url: "https://solonombre.example.com/" });

  // la API rechaza un archivo que no es imagen aunque diga serlo, y un sponsor vacío; no deja nada
  const fake = await page.request.post("/api/admin/sponsor", { multipart: { name: "E2E falso", file: { name: "x.png", mimeType: "image/png", buffer: Buffer.concat([Buffer.from("MZ"), Buffer.alloc(200, 1)]) } } });
  expect(fake.status()).toBe(415);
  expect((await page.request.post("/api/admin/sponsor", { multipart: { name: "  " } })).status()).toBe(400);
  expect(await rows()).toHaveLength(3);

  // portada: banda visible y SIEMPRE en loop; el sponsor con nombre es un enlace externo que se llama como él; el otro, solo el logo
  {
    const { p, close } = await publicHome(page);
    const band = p.locator("section.lp-sponsors");
    const real = band.locator("ul:not([inert])");
    await expect(band.getByRole("heading", { name: "Nos acompañan" })).toBeVisible();
    const link = band.getByRole("link", { name: /E2E Bodega/ });
    await expect(link).toHaveAttribute("href", "https://instagram.com/e2e.bodega");
    await expect(link).toHaveAttribute("target", "_blank");
    await expect(link).toHaveAttribute("rel", /noopener/);
    await expect(real.getByText("E2E Bodega", { exact: true })).toBeVisible();
    await expect(band.getByRole("img", { name: "Sponsor de Cachorros Producciones" })).toHaveCount(1);
    await expect(band.getByRole("link", { name: /E2E Solo Nombre/ })).toHaveAttribute("href", "https://solonombre.example.com/");
    // pocos sponsors también pasan en loop: se repiten para cubrir el ancho, sin huecos
    await expect(band.locator(".spn")).toHaveAttribute("data-loop", "true");
    await expect(band.getByRole("button")).toHaveCount(0); // sin botón de pausa (decisión del propietario)
    const { track, view } = await band.locator(".spn__viewport").evaluate((el) => ({ track: el.firstElementChild!.getBoundingClientRect().width, view: el.clientWidth }));
    expect(track / 2).toBeGreaterThanOrEqual(view);
    const axe = await new AxeBuilder({ page: p }).include("section.lp-sponsors").analyze();
    expect(axe.violations.map((v) => v.id)).toEqual([]);
    await close();
  }

  // edición: ocultar el nombre (sigue siendo el nombre accesible del logo) y quitar el enlace
  await page.getByRole("button", { name: "Editar E2E Bodega" }).click();
  await dialog().getByLabel("Mostrar el nombre debajo del logo").uncheck();
  await dialog().getByLabel("Enlace (opcional)").fill("");
  await dialog().getByRole("button", { name: "Guardar cambios" }).click();
  await expect(page.locator('.toast--success').last()).toContainText("Sponsor actualizado");
  expect((await rows())[0]).toMatchObject({ name: "E2E Bodega", show_name: false, url: null });

  // reemplazar el logo borra el anterior del bucket
  const before = (await rows())[0]!.image_path!;
  await page.getByRole("button", { name: "Editar E2E Bodega" }).click();
  await dialog().getByLabel("Logo (podés reemplazarlo o quitarlo)").setInputFiles({ name: "nuevo.png", mimeType: "image/png", buffer: gradientPng(500, 250) });
  await dialog().getByRole("button", { name: "Guardar cambios" }).click();
  await expect(page.locator('.toast--success').last()).toContainText("Sponsor actualizado");
  const after = (await rows())[0]!.image_path;
  expect(after).not.toBe(before);
  expect((await db().from("site_media").select("id").eq("path", before)).data).toHaveLength(0);

  // quitar el logo de uno que tiene nombre: queda como marca escrita y el archivo se borra
  const logoOut = (await rows())[0]!.image_path;
  await page.getByRole("button", { name: "Editar E2E Bodega" }).click();
  await dialog().getByRole("button", { name: "Quitar el logo actual" }).click();
  await expect(dialog().locator(".sp-preview__word")).toHaveText("E2E Bodega");
  await dialog().getByRole("button", { name: "Guardar cambios" }).click();
  await expect(page.locator('.toast--success').last()).toContainText("Sponsor actualizado");
  expect((await rows())[0]!.image_path).toBeNull();
  expect((await db().from("site_media").select("id").eq("path", logoOut!)).data).toHaveLength(0);
  // y al que no tiene nombre no se le puede quitar el logo (no ofrece el botón y la API lo rechaza)
  const noName = (await rows())[1]!;
  expect((await page.request.post("/api/admin/sponsor", { multipart: { id: noName.id, name: "", removeImage: "1" } })).status()).toBe(400);

  // orden: el segundo pasa adelante
  await page.getByRole("button", { name: "Mover Sponsor 2 antes" }).click();
  await expect.poll(async () => (await rows()).map((r) => r.name)).toEqual([null, "E2E Bodega", "E2E Solo Nombre"]);

  {
    const { p, close } = await publicHome(page);
    const real = p.locator("section.lp-sponsors ul:not([aria-hidden])");
    await expect(real.locator(".spn__word", { hasText: "E2E Bodega" })).toBeVisible();
    await expect(real.getByRole("link")).toHaveCount(1); // solo el de «Solo Nombre» tiene enlace
    await close();
  }

  // baja: confirma, renumera y borra el logo
  const gone = (await rows())[0]!.image_path!;
  await page.getByRole("button", { name: "Quitar Sponsor 1" }).click();
  await dialog().getByRole("button", { name: "Quitar sponsor" }).click();
  await expect(page.locator('.toast--success').last()).toContainText("quitado");
  list = await rows();
  expect(list.map((r) => [r.position, r.name])).toEqual([[1, "E2E Bodega"], [2, "E2E Solo Nombre"]]);
  expect((await db().from("site_media").select("id").eq("path", gone)).data).toHaveLength(0);
  // y uno sin logo también se quita
  await page.getByRole("button", { name: "Quitar E2E Solo Nombre" }).click();
  await dialog().getByRole("button", { name: "Quitar sponsor" }).click();
  await expect(page.locator('.toast--success').last()).toContainText("quitado");
  expect((await rows()).map((r) => r.name)).toEqual(["E2E Bodega"]);
});

test("sponsors: con muchos, la tira pasa en loop, se frena con el puntero y el teclado, y respeta «reducir movimiento»", async ({ page }) => {
  // 11 sponsors cargados directo en la base + 1 por el panel (que además refresca la caché de la portada)
  await db().from("sponsors").delete().gte("position", 1);
  await db().from("sponsors").insert(Array.from({ length: 11 }, (_, i) => ({ position: i + 1, image_path: "/media/pista-01.jpg", name: `E2E Marca ${i + 1}`, show_name: true, url: `https://marca${i + 1}.example.com/` })));
  await loginStaffUI(page, admin);
  await page.goto("/admin/sponsors");
  await page.waitForLoadState("networkidle");
  await page.getByRole("button", { name: /^Agregar sponsor/ }).click();
  await page.getByRole("dialog").getByLabel("Logo (opcional si cargás el nombre)").setInputFiles({ name: "doce.png", mimeType: "image/png", buffer: gradientPng(300, 300) });
  await page.getByRole("dialog").getByRole("button", { name: "Agregar sponsor" }).click();
  await expect(page.locator('.toast--success').last()).toContainText("Sponsor agregado");

  {
    const { p, close } = await publicHome(page);
    const sp = p.locator("section.lp-sponsors .spn");
    await expect(sp).toHaveAttribute("data-loop", "true");
    // la copia de la vuelta no existe para el teclado ni para el lector de pantalla
    await expect(sp.locator("ul[aria-hidden=true]").first()).toBeAttached();
    await expect(sp.locator("ul:not([aria-hidden])")).toHaveCount(1);
    await expect(sp.locator("ul[aria-hidden=true] a:not([tabindex='-1'])")).toHaveCount(0);
    // las copias se pueden clicar: abren el enlace del sponsor en otra pestaña (se responde localmente, sin salir a internet)
    await p.context().route(/\.example\.com/, (r) => r.fulfill({ contentType: "text/html", body: "ok" }));
    const copy = sp.locator("ul[aria-hidden=true] a").first();
    const popup = p.context().waitForEvent("page");
    await copy.dispatchEvent("click");
    const opened = await popup;
    expect(opened.url()).toBe(await copy.getAttribute("href"));
    await opened.close();
    await expect(p.locator("section.lp-sponsors").getByRole("link")).toHaveCount(11);
    // sin botón de pausa; se frena al pasar el puntero
    await expect(p.locator("section.lp-sponsors").getByRole("button")).toHaveCount(0);
    const state = () => sp.locator(".spn__track").evaluate((el) => getComputedStyle(el).animationPlayState);
    expect(await state()).toBe("running");
    await sp.hover();
    await expect.poll(state).toBe("paused");
    await p.mouse.move(5, 5);
    await expect.poll(state).toBe("running");
    // con el teclado: la tira se frena y el logo enfocado queda a la vista (aunque estuviera fuera de pantalla)
    const last = p.locator("section.lp-sponsors").getByRole("link").last();
    await last.focus();
    await expect(sp).toHaveAttribute("data-manual", "true");
    await expect.poll(async () => { const b = await last.boundingBox(); return !!b && b.x >= 0 && b.x + b.width <= 1280; }).toBe(true);
    await close();
  }
  {
    const { p, close } = await publicHome(page, { reducedMotion: "reduce", width: 390 });
    const sp = p.locator("section.lp-sponsors .spn");
    await expect(p.getByRole("heading", { name: "Nos acompañan" })).toBeVisible();
    await expect(sp).not.toHaveAttribute("data-loop", /.*/);
    await expect(sp.locator("ul")).toHaveCount(1);
    // se recorre deslizando: la tira es más ancha que la pantalla y desplazable, sin desbordar la página
    const { scroll, client, page: pageWidth } = await sp.locator(".spn__viewport").evaluate((el) => ({ scroll: el.scrollWidth, client: el.clientWidth, page: document.documentElement.scrollWidth }));
    expect(scroll).toBeGreaterThan(client);
    expect(pageWidth).toBeLessThanOrEqual(390);
    await close();
  }
});
