import { expect, test } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { adminClient, createUser, deleteUser, dropTestEvent, reserveAs, type TestUser } from "../helpers/local";
import { loginStaffUI } from "./helpers";

// T01 (staff) / REQ-08: gestionar eventos desde la interfaz y verlo reflejado en el sitio público.

test.describe("gestión de eventos (administración)", () => {
  let admin: TestUser;
  let pay: TestUser;
  const created: string[] = [];
  const venueName = `Salón de prueba ${randomUUID().slice(0, 6)}`;
  const editedVenue = `Club Nuevo ${randomUUID().slice(0, 6)}`;
  const testVenue = `Salón Los Aromos ${randomUUID().slice(0, 6)}`;
  /** La dirección del editor lleva el código corto (cs0001…); las consultas usan el id interno. */
  const idFromUrl = async (page: import("@playwright/test").Page) => (await adminClient().from("events").select("id").eq("code", page.url().split("/").pop()!).single()).data!.id;
  test.beforeAll(async () => { [admin, pay] = await Promise.all([createUser({ role: "admin" }), createUser({ role: "payments" })]); });
  test.afterAll(async () => {
    for (const id of created) await dropTestEvent(id);
    await adminClient().from("venues").delete().in("name", [venueName, editedVenue, testVenue]); // salones que crearon las pruebas
    await Promise.all([deleteUser(admin.id), deleteUser(pay.id)]);
  });

  test("crear evento en una ventana → visible al instante → agregar tanda → pausar venta → cupo protegido → borrar con confirmación", async ({ page, browser }) => {
    test.setTimeout(120_000); // recorrido largo: alta, tanda, pausa, cupo y borrado
    const title = `Noche de prueba ${randomUUID().slice(0, 6)}`;
    const slug = title.toLowerCase().replace(/[^a-z0-9]+/g, "-");
    await loginStaffUI(page, admin, "/admin/eventos");
    await expect(page.getByRole("heading", { name: "Eventos", level: 1 })).toBeVisible();
    await page.getByRole("button", { name: "Nuevo evento" }).click();

    // La ventana pide lo mínimo: sin enlace, sin estado, sin pausa y sin selector de salón.
    const nuevo = page.getByRole("dialog", { name: "Nuevo evento" });
    await expect(nuevo.getByLabel("Enlace (slug)")).toHaveCount(0);
    await expect(nuevo.getByLabel("Estado")).toHaveCount(0);
    await expect(nuevo.getByLabel(/Pausar la venta/)).toHaveCount(0);
    await expect(nuevo.getByRole("textbox", { name: "Dirección del salón" })).toBeVisible();
    await nuevo.getByRole("button", { name: "Crear evento" }).click();
    await expect(nuevo.getByText("Completá el nombre del salón y la localidad.")).toBeVisible(); // validación junto al campo
    await nuevo.getByLabel("Nombre del evento").fill(title);
    await nuevo.getByLabel("Fecha y hora (Córdoba)").fill("2027-03-06T22:00");
    await nuevo.getByLabel("Nombre del salón").fill(venueName);
    await nuevo.getByLabel("Localidad").fill("Alta Gracia");
    await nuevo.getByRole("button", { name: "Crear evento" }).click();
    await page.waitForURL(/\/admin\/eventos\/cs[0-9]{4,}$/, { timeout: 15000 });
    const id = await idFromUrl(page);
    created.push(id);

    // No hay borrador: el público lo ve de inmediato, con el salón escrito.
    const anon = await (await browser.newContext()).newPage();
    expect((await anon.goto(`/eventos/${slug}`))?.status()).toBe(200);
    await expect(anon.getByText(`${venueName}, Alta Gracia`).first()).toBeVisible();
    const fallback = new URL((await anon.getByRole("link", { name: /Cómo llegar/ }).getAttribute("href"))!);
    expect(fallback.searchParams.get("destination")).toBe(`${venueName}, Alta Gracia, Argentina`);
    await expect(page.getByLabel("Estado", { exact: true })).toHaveCount(0);

    // Agregar una tanda.
    await page.getByRole("button", { name: "Agregar tanda" }).click();
    const nueva = page.getByRole("dialog", { name: "Agregar tanda" });
    await nueva.getByLabel("Nombre").fill("Tanda 1");
    await nueva.getByLabel("Precio (ARS)").fill("15.000");
    await nueva.getByLabel("Cupo").fill("5");
    await nueva.getByRole("button", { name: "Agregar tanda" }).click();
    await expect(page.getByRole("button", { name: "Editar la tanda Tanda 1" })).toBeVisible({ timeout: 15000 });
    await expect(nueva).toHaveCount(0);
    await anon.goto(`/eventos/${slug}`);
    await expect(anon.getByText("$ 15.000").first()).toBeVisible();
    await expect(anon.getByText("Entradas a la venta").first()).toBeVisible();

    // Cambiar la dirección se refleja en el sitio; el enlace no cambia.
    await page.getByLabel("Nombre del salón").fill(editedVenue);
    await page.getByLabel("Localidad").fill("Villa Carlos Paz");
    await page.getByLabel("Dirección del salón").fill("Av. San Martín 123");
    await page.getByRole("button", { name: "Guardar cambios" }).click();
    await expect(page.getByText("Evento guardado")).toBeVisible({ timeout: 15000 });
    await anon.goto(`/eventos/${slug}`);
    await expect(anon.getByText(`${editedVenue}, Villa Carlos Paz`).first()).toBeVisible();
    const updated = new URL((await anon.getByRole("link", { name: /Cómo llegar/ }).getAttribute("href"))!);
    expect(updated.searchParams.get("destination")).toBe("Av. San Martín 123, Villa Carlos Paz, Argentina");

    // Pausar la venta (solo existe al editar): se refleja de inmediato y la compra se bloquea.
    await page.getByLabel(/Pausar la venta/).check();
    await page.getByRole("button", { name: "Guardar cambios" }).click();
    await expect(page.getByText("Evento guardado")).toBeVisible({ timeout: 15000 });
    await anon.goto(`/eventos/${slug}`);
    await expect(anon.getByText("Venta pausada").first()).toBeVisible();
    await page.getByLabel(/Pausar la venta/).uncheck();
    await page.getByRole("button", { name: "Guardar cambios" }).click();
    await expect(page.getByText("Evento guardado")).toBeVisible({ timeout: 15000 });

    // El aforo no puede bajar por debajo de lo reservado.
    const buyer = await createUser();
    try {
      await reserveAs(buyer, slug, 3);
      await page.reload();
      await expect(page.getByText("3 de 5").first()).toBeVisible();
      await page.getByRole("button", { name: "Editar la tanda Tanda 1" }).click();
      const fila = page.getByRole("dialog", { name: /Editar tanda/ });
      await expect(fila.getByText("3 de 5")).toBeVisible();
      await fila.getByLabel("Cupo").fill("2");
      await fila.getByRole("button", { name: "Guardar tanda" }).click();
      await expect(fila.getByRole("alert").filter({ hasText: "ya están reservadas" })).toBeVisible({ timeout: 15000 });
      await fila.getByLabel("Cupo").fill("10");
      await fila.getByRole("button", { name: "Guardar tanda" }).click();
      await expect(page.locator(".toast--success").getByText("Tanda «Tanda 1» guardada")).toBeVisible({ timeout: 15000 });
      // Una tanda con pedidos no se borra: se pide confirmación, nombrando la tanda, y el aviso queda en la ventana.
      await page.getByRole("button", { name: "Borrar la tanda Tanda 1" }).click();
      const confirmar = page.getByRole("dialog", { name: /¿Borrar la tanda «Tanda 1»\?/ });
      await expect(confirmar.getByRole("button", { name: "Conservar" })).toBeFocused(); // borrar exige intención: el foco arranca en «Conservar»
      await confirmar.getByRole("button", { name: "Borrar tanda" }).click();
      await expect(confirmar.getByRole("alert").filter({ hasText: "ya tiene pedidos" })).toBeVisible({ timeout: 15000 });
      await confirmar.getByRole("button", { name: "Conservar" }).click();
      await expect(confirmar).toHaveCount(0);

      // Un evento con pedidos tampoco se borra, y lo explica.
      await page.getByRole("button", { name: "Borrar evento" }).first().click();
      const delConVentas = page.getByRole("dialog", { name: new RegExp(`¿Borrar «${title}»\\?`) });
      await delConVentas.getByRole("button", { name: "Borrar evento" }).click();
      await expect(delConVentas.getByRole("alert").filter({ hasText: "ya tiene pedidos o entradas" })).toBeVisible({ timeout: 15000 });
      await delConVentas.getByRole("button", { name: "Conservar" }).click();
    } finally {
      await deleteUser(buyer.id);
    }
    await anon.context().close();
  });

  test("la dirección manual llega a la ficha con un enlace de indicaciones sin consultar Places", async ({ page, browser }) => {
    const placesRequests: string[] = [];
    page.on("request", (request) => {
      if (/\/api\/admin\/lugares|places\.googleapis\.com/.test(request.url())) placesRequests.push(request.url());
    });
    await loginStaffUI(page, admin, "/admin/eventos");
    await page.getByRole("button", { name: "Nuevo evento" }).click();
    const nuevo = page.getByRole("dialog", { name: "Nuevo evento" });
    const address = "Av. Sarmiento 100, Alta Gracia, Córdoba, Argentina";
    await nuevo.getByLabel("Nombre del salón").fill(testVenue);
    await nuevo.getByLabel("Localidad").fill("Alta Gracia");
    await nuevo.getByLabel("Dirección del salón").fill(address);
    await nuevo.getByLabel("Nombre del evento").fill(`Evento con dirección ${randomUUID().slice(0, 6)}`);
    await nuevo.getByLabel("Fecha y hora (Córdoba)").fill("2027-06-05T22:00");
    await nuevo.getByRole("button", { name: "Crear evento" }).click();
    await page.waitForURL(/\/admin\/eventos\/cs[0-9]{4,}$/, { timeout: 15000 });
    const id = await idFromUrl(page);
    created.push(id);
    await expect(page.getByLabel("Dirección del salón")).toHaveValue(address);
    expect(placesRequests).toEqual([]);

    const { data } = await adminClient().from("events").select("slug").eq("id", id).single();
    const context = await browser.newContext();
    try {
      const anon = await context.newPage();
      const pageErrors: string[] = [];
      anon.on("pageerror", (error) => pageErrors.push(error.message));
      expect((await anon.goto(`/eventos/${data!.slug}`))?.status()).toBe(200);
      const link = anon.getByRole("link", { name: /Cómo llegar/ });
      await expect(link).toContainText(address);
      const directions = new URL((await link.getAttribute("href"))!);
      expect(directions.origin + directions.pathname).toBe("https://www.google.com/maps/dir/");
      expect(directions.searchParams.get("destination")).toBe(address);
      await expect(link).toHaveAttribute("target", "_blank");
      await context.route("https://www.google.com/maps/dir/**", (route) => route.fulfill({ body: "Destino de prueba" }));
      const popupReady = anon.waitForEvent("popup");
      await link.click();
      const popup = await popupReady;
      expect(new URL(popup.url()).searchParams.get("destination")).toBe(address);
      expect(pageErrors).toEqual([]);
    } finally {
      await context.close();
    }
  });

  test("al crear un evento se puede subir su imagen (opcional, sin descripción)", async ({ page }) => {
    const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64");
    await loginStaffUI(page, admin, "/admin/eventos");
    await page.getByRole("button", { name: "Nuevo evento" }).click();
    const nuevo = page.getByRole("dialog", { name: "Nuevo evento" });
    await expect(nuevo.getByLabel("Imagen del evento (opcional)")).toBeVisible();
    await expect(nuevo.getByLabel(/Descripción de la imagen/)).toHaveCount(0);
    await nuevo.getByLabel("Nombre del evento").fill("Evento con foto");
    await nuevo.getByLabel("Fecha y hora (Córdoba)").fill("2027-07-03T22:00");
    await nuevo.getByLabel("Nombre del salón").fill(venueName);
    await nuevo.getByLabel("Localidad").fill("Alta Gracia");
    await nuevo.getByLabel("Imagen del evento (opcional)").setInputFiles({ name: "foto.png", mimeType: "image/png", buffer: PNG });
    await expect(nuevo.getByAltText("Vista previa de la imagen elegida")).toBeVisible();
    await nuevo.getByRole("button", { name: "Crear evento" }).click();
    await page.waitForURL(/\/admin\/eventos\/cs[0-9]{4,}$/, { timeout: 20000 });
    const id = await idFromUrl(page);
    created.push(id);
    const { data } = await adminClient().from("events").select("cover_path, cover_alt").eq("id", id).single();
    expect(data!.cover_path).toMatch(/^uploads\//);
    expect(data!.cover_alt).toBe("Evento con foto"); // sin descripción propia: usa el título
    await expect(page.getByLabel(/Descripción de la imagen/)).toHaveCount(0); // tampoco al editar
  });

  test("al crear un evento se cargan sus tandas en la misma ventana", async ({ page, browser }) => {
    await loginStaffUI(page, admin, "/admin/eventos");
    await page.getByRole("button", { name: "Nuevo evento" }).click();
    const nuevo = page.getByRole("dialog", { name: "Nuevo evento" });
    await nuevo.getByLabel("Nombre del evento").fill("Evento con tandas");
    await nuevo.getByLabel("Fecha y hora (Córdoba)").fill("2027-08-07T22:00");
    await nuevo.getByLabel("Nombre del salón").fill(venueName);
    await nuevo.getByLabel("Localidad").fill("Alta Gracia");
    await nuevo.getByRole("button", { name: "Agregar tanda" }).click();
    await nuevo.getByRole("button", { name: "Crear evento" }).click();
    await expect(nuevo.getByText("Completá el nombre y el precio de la tanda 1")).toBeVisible(); // validación junto al campo
    const t1 = nuevo.locator(".newev__batch").first();
    await t1.getByLabel("Nombre").fill("Anticipada");
    await t1.getByLabel("Precio (ARS)").fill("12.000");
    await t1.getByLabel("Cupo").fill("30");
    await nuevo.getByRole("button", { name: "Agregar tanda" }).click();
    const t2 = nuevo.locator(".newev__batch").nth(1);
    await t2.getByLabel("Precio (ARS)").fill("18.000");
    await t2.getByLabel("Cupo").fill("70");
    await nuevo.getByRole("button", { name: "Agregar tanda" }).click();
    const t3 = nuevo.locator(".newev__batch").nth(2);
    await t3.getByLabel("Nombre").fill("Puerta");
    await t3.getByLabel("Precio (ARS)").fill("25.000");
    await nuevo.getByRole("button", { name: "Crear evento" }).click();
    await expect(nuevo.getByText("La tanda 3 necesita un cupo, una fecha de cierre o las dos")).toBeVisible(); // sin cupo ni fecha no cerraría nunca
    await t3.getByLabel("Vende hasta (opcional)").fill("2027-08-07"); // solo fecha: sin límite de cupo
    await nuevo.getByRole("button", { name: "Crear evento" }).click();
    await page.waitForURL(/\/admin\/eventos\/cs[0-9]{4,}$/, { timeout: 20000 });
    const id = await idFromUrl(page);
    created.push(id);
    await expect(page.getByRole("button", { name: "Editar la tanda Anticipada" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Editar la tanda Tanda 2" })).toBeVisible();
    await expect(page.getByText("Sin límite de cupo").first()).toBeVisible(); // la tanda solo con fecha de cierre
    const { data: lotes } = await adminClient().from("ticket_batches").select("name, quota, sales_end, ticket_types!inner(event_id)").eq("ticket_types.event_id", id).order("name");
    expect(lotes!.find((l) => l.name === "Puerta")).toMatchObject({ quota: 1_000_000 });
    expect(new Date(lotes!.find((l) => l.name === "Puerta")!.sales_end!).toISOString()).toBe("2027-08-08T03:00:00.000Z"); // vale todo el 7/8 (hora de Córdoba)
    expect(lotes!.find((l) => l.name === "Anticipada")!.sales_end).toBeNull(); // solo cupo
    // Editar: se puede quitar el cupo (queda la fecha) pero no dejar la tanda sin cupo ni fecha.
    await page.getByRole("button", { name: "Editar la tanda Anticipada" }).click();
    const ed = page.getByRole("dialog", { name: /Editar tanda/ });
    await ed.getByLabel("Cupo").fill("");
    await ed.getByRole("button", { name: "Guardar tanda" }).click();
    await expect(ed.getByText("Cargá un cupo, una fecha de cierre o las dos")).toBeVisible();
    await ed.getByLabel("Vende hasta (opcional)").fill("2027-08-06");
    await ed.getByRole("button", { name: "Guardar tanda" }).click();
    await expect(ed).toHaveCount(0, { timeout: 15000 });
    const { data } = await adminClient().from("events").select("slug").eq("id", id).single();
    const anon = await (await browser.newContext()).newPage();
    await anon.goto("/eventos/" + data!.slug);
    await expect(anon.getByText("$ 12.000").first()).toBeVisible();
    await anon.context().close();
  });

  test("el enlace se genera solo y, si el título se repite, se agrega un número", async ({ page }) => {
    await loginStaffUI(page, admin, "/admin/eventos");
    const slugs: string[] = [];
    for (let i = 0; i < 2; i++) {
      await page.getByRole("button", { name: "Nuevo evento" }).click();
      const nuevo = page.getByRole("dialog", { name: "Nuevo evento" });
      await nuevo.getByLabel("Nombre del evento").fill("Noche de Salsa y Bachata"); // ya existe en la semilla
      await nuevo.getByLabel("Fecha y hora (Córdoba)").fill("2027-04-10T22:00");
      await nuevo.getByLabel("Nombre del salón").fill("Salón de ejemplo");
      await nuevo.getByLabel("Localidad").fill("Alta Gracia");
      await nuevo.getByRole("button", { name: "Crear evento" }).click();
      await page.waitForURL(/\/admin\/eventos\/cs[0-9]{4,}$/, { timeout: 15000 });
      created.push(await idFromUrl(page));
      const { data } = await adminClient().from("events").select("slug").eq("id", created.at(-1)!).single();
      slugs.push(data!.slug);
      await page.goto("/admin/eventos");
    }
    expect(slugs[0]).toMatch(/^noche-de-salsa-y-bachata-\d+$/);
    expect(slugs[1]).not.toBe(slugs[0]);
  });

  test("borrar un evento sin ventas pide confirmación y lo quita del sitio", async ({ page, browser }) => {
    await loginStaffUI(page, admin, "/admin/eventos");
    await page.getByRole("button", { name: "Nuevo evento" }).click();
    const nuevo = page.getByRole("dialog", { name: "Nuevo evento" });
    await nuevo.getByLabel("Nombre del evento").fill("Evento para borrar");
    await nuevo.getByLabel("Fecha y hora (Córdoba)").fill("2027-05-01T22:00");
    await nuevo.getByLabel("Nombre del salón").fill("Salón de ejemplo");
    await nuevo.getByLabel("Localidad").fill("Alta Gracia");
    await nuevo.getByRole("button", { name: "Crear evento" }).click();
    await page.waitForURL(/\/admin\/eventos\/cs[0-9]{4,}$/, { timeout: 15000 });
    const id = await idFromUrl(page);
    created.push(id);
    const { data } = await adminClient().from("events").select("slug").eq("id", id).single();

    await page.getByRole("button", { name: "Borrar evento" }).first().click();
    const confirmar = page.getByRole("dialog", { name: "¿Borrar «Evento para borrar»?" });
    await expect(confirmar.getByRole("button", { name: "Conservar" })).toBeFocused();
    await confirmar.getByRole("button", { name: "Conservar" }).click();
    await expect(confirmar).toHaveCount(0);
    expect((await adminClient().from("events").select("id").eq("id", id)).data).toHaveLength(1); // conservar no borra

    await page.getByRole("button", { name: "Borrar evento" }).first().click();
    await page.getByRole("dialog", { name: "¿Borrar «Evento para borrar»?" }).getByRole("button", { name: "Borrar evento" }).click();
    await page.waitForURL(/\/admin\/eventos$/, { timeout: 15000 });
    expect((await adminClient().from("events").select("id").eq("id", id)).data).toHaveLength(0);
    const anon = await (await browser.newContext()).newPage();
    expect((await anon.goto(`/eventos/${data!.slug}`))?.status()).toBe(404);
    await anon.context().close();
  });

  test("solo administración gestiona eventos: pagos recibe 404 y la base lo impide aunque se llame a la acción", async ({ page }) => {
    await loginStaffUI(page, pay);
    expect((await page.goto("/admin/eventos"))?.status()).toBe(404);
    expect((await page.goto("/admin/eventos/nuevo"))?.status()).toBe(404);
    // Aun con acceso a la API: la RLS rechaza la escritura de un rol que no es admin.
    const { data: ev } = await adminClient().from("events").select("id, title").eq("slug", "noche-de-salsa-y-bachata").single();
    const { createClient } = await import("@supabase/supabase-js");
    const env = (await import("../helpers/local")).localEnv();
    const db = createClient(env.apiUrl, env.publishableKey, { auth: { persistSession: false } });
    await db.auth.signInWithPassword({ email: pay.email, password: pay.password });
    await db.from("events").update({ title: "Hackeado" }).eq("id", ev!.id);
    const { data: still } = await adminClient().from("events").select("title").eq("id", ev!.id).single();
    expect(still!.title).toBe(ev!.title);
  });

  test("el detalle del evento muestra sus cifras (recaudado, entradas, ingresos) y ya no existe el resumen general", async ({ page }) => {
    await loginStaffUI(page, admin, "/admin/eventos/cs0001");
    const cifras = page.getByRole("region", { name: "Cifras del evento" });
    for (const k of ["Recaudado", "Pedidos confirmados", "Entradas activas", "Ya ingresaron", "Entradas tomadas"]) await expect(cifras.getByRole("term").filter({ hasText: k })).toBeVisible();
    await expect(page.getByRole("link", { name: "Resumen" })).toHaveCount(0);
    expect((await page.goto("/admin/resumen"))?.status()).toBe(404);
  });

  test("los eventos se separan en pestañas: Próximos y Anteriores, cada una con su lista", async ({ page }) => {
    await loginStaffUI(page, admin, "/admin/eventos");
    const tabs = page.getByRole("navigation", { name: "Eventos por fecha" });
    await expect(tabs.getByRole("link", { name: /^Próximos/ })).toHaveAttribute("aria-current", "page");
    await expect(page.locator('a[href="/admin/eventos/cs0001"]')).toBeVisible(); // la de la semilla, futura
    await expect(page.locator('a[href="/admin/eventos/cs0004"]')).toHaveCount(0); // la finalizada no está acá
    await tabs.getByRole("link", { name: /^Anteriores/ }).click();
    await expect(page).toHaveURL(/vista=anteriores/);
    await expect(tabs.getByRole("link", { name: /^Anteriores/ })).toHaveAttribute("aria-current", "page");
    await expect(page.locator('a[href="/admin/eventos/cs0004"]')).toBeVisible();
    await expect(page.locator('a[href="/admin/eventos/cs0001"]')).toHaveCount(0);
  });

  test("el editor usa el código corto (cs0001) y las direcciones viejas con el id largo redirigen a él", async ({ page }) => {
    await loginStaffUI(page, admin, "/admin/eventos");
    await expect(page.locator('a[href="/admin/eventos/cs0001"]')).toContainText("CS0001");
    await page.goto("/admin/eventos/10000000-0000-4000-8000-000000000001");
    await expect(page).toHaveURL(/\/admin\/eventos\/cs0001$/);
    await expect(page.getByRole("heading", { name: "Noche de Salsa y Bachata", level: 1 })).toBeVisible();
    await page.goto("/admin/eventos/CS0001");
    await expect(page).toHaveURL(/\/admin\/eventos\/cs0001$/);
    expect((await page.goto("/admin/eventos/cs9999"))?.status()).toBe(404);
    expect((await page.goto("/admin/eventos/xx0001"))?.status()).toBe(404);
  });

  test("el listado no muestra estados comunes: solo lo que se sale de lo normal", async ({ page }) => {
    await loginStaffUI(page, admin, "/admin/eventos");
    const fila = page.locator('a[href="/admin/eventos/cs0001"]'); // la de la semilla (otras pruebas crean homónimas)
    await expect(fila).toBeVisible();
    await expect(fila).not.toContainText("Publicado");
    await expect(page.getByRole("button", { name: "Nuevo evento" })).toBeVisible();
  });
});
