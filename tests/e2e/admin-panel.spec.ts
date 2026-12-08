import { expect, test } from "@playwright/test";
import { adminClient, confirmedOrder, createUser, deleteUser, type TestUser } from "../helpers/local";
import { loginUI, loginStaffUI } from "./helpers";

// Panel de administración (F08), parte que NO modifica ajustes globales: control de acceso, entradas vendidas (ahora en el detalle del evento), usuarios y roles.
// Las pruebas que cambian contacto, portada, tema o imágenes están en admin-site.spec.ts (corren aparte y al final).

const ADMIN_ONLY = ["/admin/usuarios", "/admin/sitio", "/admin/sitio/portada", "/admin/sitio/apariencia", "/admin/sponsors"];

test.describe("control de acceso del panel de administración", () => {
  let admin: TestUser, payer: TestUser, buyer: TestUser;
  test.beforeAll(async () => { [admin, payer, buyer] = await Promise.all([createUser({ role: "admin" }), createUser({ role: "payments" }), createUser()]); });
  test.afterAll(async () => { await Promise.all([admin, payer, buyer].map((u) => deleteUser(u.id))); });

  for (const route of ADMIN_ONLY) {
    test(`${route}: sin sesión pide ingresar; comprador no tiene sesión del panel; pagos no la ve (404); admin sí`, async ({ page, browser }) => {
      // sin sesión
      const anon = await browser.newContext();
      const ap = await anon.newPage();
      await ap.goto(route);
      await expect(ap).toHaveURL(/\/ingresar/);
      await anon.close();
      // comprador: su sesión es la del sitio, que el panel no reconoce → ingreso del personal, sin nada del panel
      await loginUI(page, buyer);
      await page.goto(route);
      await expect(page).toHaveURL(/\/admin\/ingresar/);
      await expect(page.locator(".side")).toHaveCount(0);
      await page.context().clearCookies();
      // pagos: tiene panel, pero no la administración
      await loginStaffUI(page, payer);
      expect((await page.goto(route))?.status()).toBe(404);
      await page.context().clearCookies();
      // admin
      await loginStaffUI(page, admin);
      expect((await page.goto(route))?.status()).toBe(200);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    });
  }

  test("la navegación del panel muestra Administración y Sitio web solo al admin", async ({ page }) => {
    await loginStaffUI(page, payer);
    await page.goto("/admin");
    const side = page.getByRole("navigation", { name: "Panel de administración" });
    await expect(side.getByRole("link", { name: "Pedidos" })).toBeVisible();
    await expect(side.getByRole("link", { name: "Usuarios" })).toHaveCount(0);
    await expect(side.getByRole("link", { name: "Portada" })).toHaveCount(0);
    await page.context().clearCookies();
    await loginStaffUI(page, admin);
    await page.goto("/admin");
    for (const l of ["Usuarios", "Contacto y redes", "Portada", "Apariencia"]) await expect(side.getByRole("link", { name: l })).toBeVisible();
  });

  test("subir imágenes y guardar ajustes está protegido en el servidor, no solo en la pantalla", async ({ page, request }) => {
    // sin sesión
    expect((await request.post("/api/admin/imagen", { multipart: { alt: "x", target: "hero", file: { name: "a.png", mimeType: "image/png", buffer: Buffer.from("x") } } })).status()).toBe(401);
    // comprador (sin sesión del panel → 401) y pagos (con sesión del panel, sin rol de administración → 403)
    for (const [u, code] of [[buyer, 401], [payer, 403]] as const) {
      await (u === buyer ? loginUI(page, u) : loginStaffUI(page, u));
      const r = await page.request.post("/api/admin/imagen", { multipart: { alt: "Prueba", target: "hero", file: { name: "a.png", mimeType: "image/png", buffer: Buffer.from("x") } } });
      expect(r.status()).toBe(code);
      await page.context().clearCookies();
    }
    // otro origen
    await loginStaffUI(page, admin);
    const evil = await page.request.post("/api/admin/imagen", { headers: { origin: "https://evil.example" }, multipart: { alt: "Prueba", target: "hero", file: { name: "a.png", mimeType: "image/png", buffer: Buffer.from("x") } } });
    expect(evil.status()).toBe(403);
  });
});

test.describe("entradas vendidas y usuarios", () => {
  let admin: TestUser, payer: TestUser, buyer: TestUser, other: TestUser;
  let eventTitle = "";
  test.beforeAll(async () => {
    [admin, payer, buyer, other] = await Promise.all([createUser({ role: "admin" }), createUser({ role: "payments" }), createUser({ name: "Compradora Panel Entradas" }), createUser({ name: "Persona Sin Compras" })]);
    await confirmedOrder(buyer, payer, { quantity: 2 });
    const { data } = await adminClient().from("events").select("title").eq("slug", "noche-de-salsa-y-bachata").single();
    eventTitle = data?.title ?? "";
  });
  test.afterAll(async () => { await Promise.all([admin, payer, buyer, other].map((u) => deleteUser(u.id))); });

  test("el detalle del evento muestra las entradas vendidas, filtra y no expone el código completo del QR", async ({ page }) => {
    await loginStaffUI(page, admin);
    expect((await page.goto("/admin/entradas"))?.status()).toBe(404); // la sección separada ya no existe
    await page.goto("/admin/eventos/cs0001");
    const panel = page.locator("#entradas");
    const filtrar = async (q: string, estado = "") => { await panel.getByLabel("Estado de la entrada").selectOption(estado); await panel.getByLabel("Comprador o pedido").fill(q); await panel.getByRole("button", { name: "Filtrar" }).click(); };
    expect(await panel.locator(".tix-row").count()).toBeLessThanOrEqual(15); // una página, nunca todo
    await filtrar(buyer.email);
    await expect(panel.getByRole("status")).toContainText("2 entradas");
    await expect(panel.getByText("Compradora Panel Entradas").first()).toBeVisible();
    await expect(panel.getByText(buyer.email).first()).toBeVisible();
    await expect(panel.getByText("Pedido #").first()).toBeVisible();
    expect(eventTitle).not.toBe("");
    // el código completo (T + 32 caracteres) no aparece en la página
    const html = await page.content();
    expect(html).not.toMatch(/T[0-9a-f]{32}/);
    // «Ver QR»: abre la entrada completa (imagen) para reenviarla; el código en texto sigue sin mostrarse
    await panel.getByRole("button", { name: /Ver QR de la entrada 1/ }).click();
    const dlg = page.getByRole("dialog", { name: "QR de la entrada" });
    await expect(dlg.getByRole("img", { name: /QR de la entrada 1 de Compradora Panel Entradas/ })).toBeVisible({ timeout: 15000 });
    await expect(dlg.getByRole("link", { name: "Descargar" })).toHaveAttribute("href", /^data:image\/png;base64,/);
    expect(await page.content()).not.toMatch(/T[0-9a-f]{32}/);
    await page.keyboard.press("Escape");
    await expect(dlg).toBeHidden();
    // filtros
    await filtrar(buyer.email, "anulado");
    await expect(panel.getByText("No hay entradas con ese filtro.")).toBeVisible();
    await filtrar(buyer.email, "ingreso");
    await expect(panel.getByText("No hay entradas con ese filtro.")).toBeVisible();
    await filtrar("zzz-no-existe-zzz");
    await expect(panel.getByText("No hay entradas con ese filtro.")).toBeVisible();
  });

  test("las entradas vendidas se paginan de a 15 y cada página se pide al servidor", async ({ page }) => {
    const heavy = await createUser({ name: "Compradora Muchas Entradas" });
    try {
      for (let i = 0; i < 3; i++) await confirmedOrder(heavy, payer, { quantity: 6 }); // 18 entradas
      await loginStaffUI(page, admin, "/admin/eventos/cs0001");
      const panel = page.locator("#entradas");
      await panel.getByLabel("Comprador o pedido").fill(heavy.email);
      await panel.getByRole("button", { name: "Filtrar" }).click();
      await expect(panel.getByRole("status")).toContainText("18 entradas");
      await expect(panel.locator(".tix-row")).toHaveCount(15);
      await expect(panel.getByText("Página 1 de 2")).toBeVisible();
      await expect(panel.getByRole("button", { name: "Anterior" })).toBeDisabled();
      const pedidas: string[] = [];
      page.on("request", (r) => { if (r.method() === "POST" && r.headers()["next-action"]) pedidas.push(r.url()); });
      await panel.getByRole("button", { name: "Siguiente" }).click();
      await expect(panel.getByText("Página 2 de 2")).toBeVisible();
      await expect(panel.locator(".tix-row")).toHaveCount(3);
      await expect(panel.getByRole("button", { name: "Siguiente" })).toBeDisabled();
      expect(pedidas.length).toBe(1); // cambiar de página = una sola petición al servidor
      await panel.getByRole("button", { name: "Anterior" }).click();
      await expect(panel.locator(".tix-row")).toHaveCount(15);
    } finally { await deleteUser(heavy.id); }
  });

  test("«Usuarios» busca por nombre o correo y muestra compras por persona", async ({ page }) => {
    await loginStaffUI(page, admin);
    await page.goto("/admin/usuarios");
    await page.getByLabel("Buscar por nombre o correo").fill(buyer.email);
    await page.getByRole("button", { name: "Buscar" }).click();
    await expect(page.getByText("Compradora Panel Entradas")).toBeVisible();
    await expect(page.getByText("1 pedidos · 2 entradas")).toBeVisible();
    await expect(page.getByText("Persona Sin Compras")).toHaveCount(0);
  });

  test("dar y quitar un rol: queda aplicado, auditado y respeta las salvaguardas", async ({ page }) => {
    await loginStaffUI(page, admin);
    await page.goto(`/admin/usuarios?q=${encodeURIComponent(other.email)}`);
    await page.getByRole("button", { name: "Dar un rol" }).click();
    await page.getByRole("dialog", { name: "Dar un rol" }).getByRole("radio", { name: /^Pagos/ }).check();
    await page.getByRole("button", { name: "Otorgar rol" }).click();
    await expect(page.getByText("Rol otorgado.")).toBeVisible();
    await expect(page.locator(".status", { hasText: "Pagos" })).toBeVisible();
    const { data: roles } = await adminClient().from("staff_roles").select("role").eq("user_id", other.id);
    expect(roles?.map((r) => r.role)).toEqual(["payments"]);
    // esa persona ahora entra a la conciliación pero NO a la administración
    const ctx = await page.context().browser()!.newContext();
    const p2 = await ctx.newPage();
    await loginStaffUI(p2, other);
    expect((await p2.goto("/admin"))?.status()).toBe(200);
    expect((await p2.goto("/admin/usuarios"))?.status()).toBe(404);
    await ctx.close();
    // quitar el rol
    await page.getByRole("button", { name: /Quitar rol Pagos/ }).click();
    await expect(page.getByText("Rol quitado.")).toBeVisible();
    const { data: after } = await adminClient().from("staff_roles").select("role").eq("user_id", other.id);
    expect(after).toEqual([]);
    const { count } = await adminClient().from("audit_log").select("id", { count: "exact", head: true }).in("action", ["rol_otorgado", "rol_quitado"]).eq("entity_id", other.id);
    expect(count).toBe(2);
    // el admin no puede quitarse su propio rol: ni siquiera se ofrece el botón
    await page.goto(`/admin/usuarios?q=${encodeURIComponent(admin.email)}`);
    await expect(page.getByRole("button", { name: /Quitar rol Administración/ })).toHaveCount(0);
  });
});

test.describe("navegación lateral del panel: jerarquía y pantalla actual", () => {
  let admin: TestUser;
  test.beforeAll(async () => { admin = await createUser({ role: "admin" }); });
  test.afterAll(async () => { await deleteUser(admin.id); });

  test("tres niveles (rol → grupo → pantalla), una sola pantalla actual y bien distinguible", async ({ page }) => {
    await loginStaffUI(page, admin, "/admin/usuarios");
    const side = page.getByRole("navigation", { name: "Panel de administración" });
    if ((page.viewportSize()?.width ?? 0) >= 900) await expect(page.locator(".side__brand")).toContainText("Administración"); // quién está adentro (en el teléfono la barra es solo de secciones)
    for (const g of ["Administración", "Sitio web"]) await expect(side.getByRole("group", { name: g })).toBeAttached(); // grupos con nombre accesible
    await expect(side.getByRole("group", { name: "Operación" })).toHaveCount(0); // ya no hay grupo «Operación»
    await expect(side.getByRole("group", { name: "Administración" }).getByRole("link")).toHaveText(["Eventos", "Pedidos", "Puerta", "Usuarios"]); // Pedidos va después de Eventos; Puerta, después de Pedidos
    const current = side.locator("a[aria-current='page']");
    await expect(current).toHaveCount(1);
    await expect(current).toHaveText(/Usuarios/);
    // distinguible por peso y por fondo, no solo por color
    const other = side.getByRole("link", { name: "Eventos" });
    const style = async (l: typeof current) => l.evaluate((el) => { const c = getComputedStyle(el); return { weight: Number(c.fontWeight), bg: c.backgroundColor, shadow: c.boxShadow }; });
    const a = await style(current), b = await style(other);
    expect(a.weight).toBeGreaterThan(b.weight);
    expect(a.bg).not.toBe(b.bg);
    expect(a.shadow).not.toBe("none");
    // objetivos táctiles de al menos 44 px
    // objetivos de al menos 30 px con puntero fino (el panel se ajusta al alto de la ventana) y 44 px en pantallas táctiles
    const min = (page.viewportSize()?.width ?? 0) >= 900 ? 29.5 : 43.5;
    for (const l of await side.getByRole("link").all()) expect((await l.boundingBox())!.height).toBeGreaterThanOrEqual(min);
  });

  test("en el teléfono la barra horizontal muestra la pantalla actual sin tener que buscarla", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await loginStaffUI(page, admin, "/admin/sitio/apariencia");
    const side = page.getByRole("navigation", { name: "Panel de administración" });
    const current = side.locator("a[aria-current='page']");
    await expect(current).toBeVisible();
    await expect.poll(async () => { const n = (await side.boundingBox())!, c = (await current.boundingBox())!; return c.x >= n.x - 1 && c.x + c.width <= n.x + n.width + 1; }).toBe(true);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
  });
});

test.describe("panel lateral fijo, sin barra superior", () => {
  let admin: TestUser, door: TestUser;
  test.beforeAll(async () => { [admin, door] = await Promise.all([createUser({ role: "admin" }), createUser({ role: "door", eventSlug: "noche-de-salsa-y-bachata" })]); });
  test.afterAll(async () => { await Promise.all([admin, door].map((u) => deleteUser(u.id))); });

  test("el panel no tiene barra superior: logo y «Cerrar sesión» viven en el panel lateral, en ese orden", async ({ page }) => {
    await loginStaffUI(page, admin, "/admin/sitio");
    await expect(page.locator("header.appbar")).toHaveCount(0); // el contenido queda libre
    const side = page.locator(".side");
    await expect(side.getByRole("link", { name: /Cachorros Producciones, inicio/ })).toBeVisible(); // el logo
    const wide = (page.viewportSize()?.width ?? 0) >= 900;
    const logout = side.getByRole("button", { name: "Cerrar sesión" });
    await expect(logout).toBeVisible();
    if (wide) {
      // abajo de todo, después de «Ver el sitio»
      const site = (await side.getByRole("link", { name: /Ver el sitio/ }).boundingBox())!, out = (await logout.boundingBox())!, panel = (await side.boundingBox())!;
      expect(out.y).toBeGreaterThan(site.y);
      expect(out.y + out.height).toBeGreaterThan(panel.y + panel.height - 40);
      const last = (await side.getByRole("navigation").getByRole("link").last().boundingBox())!;
      expect(out.y).toBeGreaterThan(last.y + last.height); // y también después de todas las secciones
    } else {
      expect((await logout.boundingBox())!.y).toBeLessThan(80); // en el teléfono, arriba junto al logo
    }
  });

  test("en escritorio el panel está fijo y no se desplaza: solo se mueve el contenido", async ({ page }) => {
    test.skip((page.viewportSize()?.width ?? 0) < 900, "en el teléfono es una barra superior");
    await loginStaffUI(page, admin, "/admin/sitio");
    for (const [w, h] of [[1280, 720], [1366, 768], [1440, 900], [1024, 640]] as Array<[number, number]>) {
      await page.setViewportSize({ width: w, height: h });
      const m = await page.locator(".side").evaluate((el) => ({ scroll: el.scrollHeight, client: el.clientHeight }));
      expect(m.scroll, `el panel entra sin desplazarse a ${w}×${h}`).toBeLessThanOrEqual(m.client);
    }
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(200); // el contenido sí se movió
    const box = (await page.locator(".side").boundingBox())!;
    expect(Math.abs(box.y)).toBeLessThan(1); // el panel no (con tolerancia de subpíxel)
    await expect(page.locator(".side").getByRole("button", { name: "Cerrar sesión" })).toBeInViewport();
  });

  test("las pantallas sin panel lateral: la puerta del escáner conserva su barra superior y el ingreso es una pantalla propia", async ({ page, browser }) => {
    await loginStaffUI(page, door, "/puerta/noche-de-salsa-y-bachata");
    await expect(page.locator("header.appbar")).toHaveCount(1);
    await expect(page.locator("header.appbar").getByRole("button", { name: "Cerrar sesión" })).toBeVisible();
    const anon = await browser.newContext();
    const p = await anon.newPage();
    await p.goto("/admin/ingresar");
    await expect(p.locator(".door-in")).toHaveCount(1); // pantalla propia del equipo, distinta del ingreso de compradores
    await expect(p.getByRole("img", { name: "Cachorros Producciones" })).toBeVisible();
    await expect(p.getByRole("link", { name: "Ingresá desde el sitio" })).toHaveAttribute("href", "/ingresar");
    await expect(p.getByRole("button", { name: "Cerrar sesión" })).toHaveCount(0);
    await anon.close();
  });
});
