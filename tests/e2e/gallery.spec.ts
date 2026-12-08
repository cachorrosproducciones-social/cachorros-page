import { expect, test, type Page } from "@playwright/test";
import { adminClient, createUser, deleteUser, type TestUser } from "../helpers/local";
import { gradientPng } from "../helpers/png";
import { loginStaffUI, loginUI } from "./helpers";

// Galería estilo Pinterest (fotos y videos). CAMBIA contenido público compartido: corre en el proyecto «site-admin», en serie.
// Deja la galería como estaba: borra solo lo que subió esta corrida (filas y archivos).
test.describe.configure({ mode: "serial" });

let admin: TestUser;
let buyer: TestUser;
let initialIds = new Set<string>();

test.beforeAll(async () => {
  admin = await createUser({ role: "admin" });
  buyer = await createUser();
  initialIds = new Set(((await adminClient().from("gallery_items").select("id")).data ?? []).map((r) => r.id));
});
test.afterAll(async () => {
  const db = adminClient();
  const { data: rows } = await db.from("gallery_items").select("id, path, poster_path");
  const mine = (rows ?? []).filter((r) => !initialIds.has(r.id));
  if (mine.length) {
    await db.from("gallery_items").delete().in("id", mine.map((r) => r.id));
    await db.storage.from("gallery").remove(mine.flatMap((r) => [r.path, r.poster_path].filter((p): p is string => !!p)));
  }
  const { data: pend } = await db.storage.from("gallery").list("pending", { limit: 1000 });
  if (pend?.length) await db.storage.from("gallery").remove(pend.map((o) => `pending/${o.name}`));
  await deleteUser(admin.id);
  await deleteUser(buyer.id);
});

/** Un WebM real de 1,2 s generado en el navegador (Chromium de Playwright no reproduce H.264/MP4). */
async function makeWebm(page: Page): Promise<Buffer> {
  const b64 = await page.evaluate(async () => {
    const c = document.createElement("canvas");
    c.width = 320; c.height = 400;
    const ctx = c.getContext("2d")!;
    const rec = new MediaRecorder(c.captureStream(25), { mimeType: "video/webm" });
    const parts: Blob[] = [];
    rec.ondataavailable = (e) => parts.push(e.data);
    const done = new Promise<void>((r) => (rec.onstop = () => r()));
    rec.start(100);
    const t0 = performance.now();
    await new Promise<void>((resolve) => {
      const tick = () => {
        const t = performance.now() - t0;
        ctx.fillStyle = `hsl(${(t / 5) % 360} 80% 50%)`; ctx.fillRect(0, 0, 320, 400);
        ctx.fillStyle = "#fff"; ctx.fillRect((t / 4) % 320, 180, 40, 40);
        if (t < 1200) requestAnimationFrame(tick); else resolve();
      };
      tick();
    });
    rec.stop();
    await done;
    const buf = new Uint8Array(await new Blob(parts, { type: "video/webm" }).arrayBuffer());
    let s = ""; for (const b of buf) s += String.fromCharCode(b);
    return btoa(s);
  });
  return Buffer.from(b64, "base64");
}

test("administración sube fotos y un video; el sitio los muestra en la grilla y los ordena, edita y quita", async ({ page, browser }) => {
  await loginStaffUI(page, admin, "/admin/galeria");
  await page.goto("/admin/galeria");
  await expect(page.getByRole("heading", { level: 1, name: "Galería" })).toBeVisible();
  const webm = await makeWebm(page);

  await page.getByRole("button", { name: /Agregar fotos y videos/ }).click();
  const dialog = page.getByRole("dialog", { name: "Agregar fotos y videos" });
  await dialog.locator("#gal-files").setInputFiles([
    { name: "vertical.png", mimeType: "image/png", buffer: gradientPng(600, 900) },
    { name: "horizontal.png", mimeType: "image/png", buffer: gradientPng(1200, 800) },
    { name: "ronda.webm", mimeType: "video/webm", buffer: webm },
  ]);
  await expect(dialog.getByText("3 archivos elegidos")).toBeVisible();
  await dialog.getByRole("button", { name: "Subir 3 archivos" }).click();
  await expect(dialog.getByText("Se subió todo.")).toBeVisible({ timeout: 30000 });
  await dialog.getByRole("button", { name: "Listo" }).click();
  await expect(page.getByRole("status")).toContainText("Se agregaron 3 piezas");

  const list = page.getByRole("list", { name: /Fotos y videos de la galería/ });
  // Lo último que se sube va primero: el video es la pieza 1.
  await expect(list.getByRole("listitem", { name: "Video 1" })).toBeVisible();
  await expect(list.getByRole("listitem", { name: "Foto 3" })).toBeVisible();

  // Las proporciones quedaron guardadas (la foto horizontal achicada a 2000 px máximo no aplica: es chica) y el video tiene cuadro fijo.
  const db = adminClient();
  const { data: rows } = await db.from("gallery_items").select("kind, width, height, poster_path, path").order("position");
  const mine = (rows ?? []).slice(0, 3);
  expect(mine.map((r) => r.kind)).toEqual(["video", "image", "image"]);
  expect(mine[0]).toMatchObject({ width: 320, height: 400 });
  expect(mine[0]!.poster_path).toMatch(/^items\/.+\.jpg$/);
  expect(mine[1]).toMatchObject({ width: 1200, height: 800, poster_path: null });
  expect(mine[1]!.path).toMatch(/\.jpg$/); // las fotos se re-codifican en JPEG (sin EXIF)
  expect((await db.storage.from("gallery").list("pending")).data ?? []).toHaveLength(0);

  // Editar: descripción y edición
  const { data: ev } = await db.from("events").select("id, title, status").neq("status", "draft").order("starts_at").limit(1).single();
  await list.getByRole("button", { name: "Editar el video 1" }).click();
  const edit = page.getByRole("dialog", { name: "Video 1" });
  await edit.getByLabel("Descripción (opcional)").fill("Ronda de bachata E2E");
  await edit.getByLabel("Edición (opcional)").selectOption(ev!.id);
  await edit.getByRole("button", { name: "Guardar" }).click();
  await expect(page.getByRole("status")).toContainText("Cambios guardados");

  // Sitio público: grilla con las piezas, el video con su cuadro fijo y control de pausa
  const ctx = await browser.newContext();
  const pub = await ctx.newPage();
  await pub.goto("/galeria");
  const grid = pub.getByRole("list", { name: "Fotos y videos de las noches" });
  await expect(grid.locator(".pin__item")).toHaveCount((rows ?? []).length);
  const video = grid.locator("video").first();
  await expect(video).toHaveAttribute("poster", /\/gallery\/items\/.+\.jpg$/);
  await expect(video).toHaveAttribute("aria-label", "Ronda de bachata E2E");
  await expect(grid.locator(".pin__ev b").first()).toHaveText(ev!.title);
  await video.scrollIntoViewIfNeeded();
  await expect.poll(() => video.evaluate((v: HTMLVideoElement) => !v.paused), { timeout: 10000 }).toBe(true); // se reproduce en pantalla
  const toggle = grid.getByRole("button", { name: "Pausar: Ronda de bachata E2E" });
  await toggle.click();
  await expect(grid.getByRole("button", { name: "Reproducir: Ronda de bachata E2E" })).toHaveAttribute("aria-pressed", "false");
  expect(await video.evaluate((v: HTMLVideoElement) => v.paused)).toBe(true);
  // La portada muestra el adelanto con el casillero a la galería
  await pub.goto("/");
  await expect(pub.getByRole("list", { name: "Adelanto de la galería" }).locator("video")).toHaveCount(1);
  await expect(pub.getByRole("link", { name: /Entrá a la galería/ })).toBeVisible();
  // Con «reducir movimiento» el video no arranca solo
  const calm = await browser.newContext({ reducedMotion: "reduce" });
  const cp = await calm.newPage();
  await cp.goto("/galeria");
  const v2 = cp.locator(".pin video").first();
  await v2.scrollIntoViewIfNeeded();
  await cp.waitForTimeout(1200);
  expect(await v2.evaluate((v: HTMLVideoElement) => v.paused)).toBe(true);
  await calm.close();

  // Ordenar y quitar
  await list.getByRole("button", { name: "Mover el video 1 después" }).click();
  await expect(list.getByRole("listitem", { name: "Video 2" })).toBeVisible();
  await list.getByRole("button", { name: "Quitar el video 2" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Quitar el video 2" }).click();
  await expect(page.getByRole("status")).toContainText("Video 2 quitado");
  const posterPath = mine[0]!.poster_path!;
  expect((await db.storage.from("gallery").list("items", { search: posterPath.slice(6) })).data ?? []).toHaveLength(0); // el archivo se borró
  await pub.goto("/galeria");
  await expect(pub.locator(".pin video")).toHaveCount(0);
  await ctx.close();
});

test("la subida se protege: sin rol no hay lugar para subir y el contenido real se comprueba", async ({ page, request }) => {
  // Sin sesión
  expect((await request.post("/api/admin/galeria/preparar", { data: { kind: "image", mime: "image/jpeg", size: 100 } })).status()).toBe(401);
  // Un comprador no es administración
  await loginUI(page, buyer);
  expect((await page.request.post("/api/admin/galeria/preparar", { data: { kind: "image", mime: "image/jpeg", size: 100 } })).status()).toBe(401);

  // Admin: formatos y tamaños fuera de regla
  await loginStaffUI(page, admin, "/admin/galeria");
  const prep = (data: Record<string, unknown>) => page.request.post("/api/admin/galeria/preparar", { data });
  expect((await prep({ kind: "video", mime: "video/quicktime", size: 100 })).status()).toBe(415);
  expect((await prep({ kind: "image", mime: "video/mp4", size: 100 })).status()).toBe(415);
  expect((await prep({ kind: "video", mime: "video/mp4", size: 60 * 1024 * 1024 })).status()).toBe(413);

  // Un PNG disfrazado de video: el servidor lo rechaza por contenido y borra lo subido
  const slot = await (await prep({ kind: "video", mime: "video/webm", size: 2000 })).json() as { file: { path: string; token: string }; poster: { path: string; token: string } };
  const db = adminClient();
  await db.storage.from("gallery").uploadToSignedUrl(slot.file.path, slot.file.token, gradientPng(40, 40), { contentType: "video/webm" });
  await db.storage.from("gallery").uploadToSignedUrl(slot.poster.path, slot.poster.token, gradientPng(40, 40), { contentType: "image/jpeg" });
  const reg = await page.request.post("/api/admin/galeria", { data: { kind: "video", path: slot.file.path, poster: slot.poster.path, width: 40, height: 40 } });
  expect(reg.status()).toBe(415);
  expect((await db.storage.from("gallery").list("pending")).data ?? []).toHaveLength(0);
  // Rutas que no entregó el paso 1
  expect((await page.request.post("/api/admin/galeria", { data: { kind: "image", path: "items/../../site-media/x.jpg", poster: null, width: 1, height: 1 } })).status()).toBe(400);
});
