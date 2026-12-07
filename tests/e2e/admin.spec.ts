import { expect, test } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { adminClient, createUser, deleteUser, dropTestEvent, reserveAs, type TestUser } from "../helpers/local";
import { loginStaffUI } from "./helpers";

// T01 (staff) / REQ-08: gestionar eventos desde la interfaz y verlo reflejado en el sitio público.

test.describe("gestión de eventos (administración)", () => {
  let admin: TestUser;
  let pay: TestUser;
  const created: string[] = [];
  test.beforeAll(async () => { [admin, pay] = await Promise.all([createUser({ role: "admin" }), createUser({ role: "payments" })]); });
  test.afterAll(async () => {
    for (const id of created) await dropTestEvent(id);
    await Promise.all([deleteUser(admin.id), deleteUser(pay.id)]);
  });

  test("crear borrador → invisible → agregar tanda → publicar → visible → pausar venta → cupo protegido", async ({ page, browser }) => {
    test.setTimeout(120_000); // recorrido largo: alta, tanda, publicación, pausa y cupo
    const title = `Noche de prueba ${randomUUID().slice(0, 6)}`;
    const slug = title.toLowerCase().replace(/[^a-z0-9]+/g, "-");
    await loginStaffUI(page, admin, "/admin/eventos");
    await expect(page.getByRole("heading", { name: "Eventos", level: 1 })).toBeVisible();
    await page.getByRole("link", { name: "Nuevo evento" }).click();

    await page.getByLabel("Título").fill(title);
    await expect(page.getByLabel("Enlace (slug)")).toHaveValue(slug); // se propone solo
    await page.getByLabel("Fecha y hora (Córdoba)").fill("2027-03-06T22:00");
    await page.getByRole("button", { name: "Crear borrador" }).click();
    await page.waitForURL(/\/admin\/eventos\/[0-9a-f-]{36}$/, { timeout: 15000 });
    const id = page.url().split("/").pop()!;
    created.push(id);

    // El borrador no existe para el público.
    const anon = await (await browser.newContext()).newPage();
    expect((await anon.goto(`/eventos/${slug}`))?.status()).toBe(404);

    // Publicar sin tandas: no se permite.
    await page.getByLabel("Estado").selectOption("published");
    await page.getByRole("button", { name: "Guardar cambios" }).click();
    await expect(page.getByRole("alert").filter({ hasText: "al menos una tanda" })).toBeVisible();

    // Agregar una tanda y publicar.
    const nueva = page.getByRole("form", { name: "Nueva tanda" });
    await nueva.getByLabel("Nombre").fill("Tanda 1");
    await nueva.getByLabel("Precio (ARS)").fill("15.000");
    await nueva.getByLabel("Cupo").fill("5");
    await nueva.getByRole("button", { name: "Agregar tanda" }).click();
    await expect(page.getByRole("form", { name: "Tanda Tanda 1" })).toBeVisible({ timeout: 15000 });
    await page.getByLabel("Estado").selectOption("published");
    await page.getByRole("button", { name: "Guardar cambios" }).click();
    await expect(page.getByText("Guardado.")).toBeVisible({ timeout: 15000 });

    // Ahora el público lo ve, con precio y estado.
    expect((await anon.goto(`/eventos/${slug}`))?.status()).toBe(200);
    await expect(anon.getByText("$ 15.000").first()).toBeVisible();
    await expect(anon.getByText("Entradas a la venta").first()).toBeVisible();

    // Pausar la venta: se refleja de inmediato y la compra se bloquea.
    await page.getByLabel(/Pausar la venta/).check();
    await page.getByRole("button", { name: "Guardar cambios" }).click();
    await expect(page.getByText("Guardado.")).toBeVisible({ timeout: 15000 });
    await anon.goto(`/eventos/${slug}`);
    await expect(anon.getByText("Venta pausada").first()).toBeVisible();
    await page.getByLabel(/Pausar la venta/).uncheck();
    await page.getByRole("button", { name: "Guardar cambios" }).click();
    await expect(page.getByText("Guardado.")).toBeVisible({ timeout: 15000 });

    // El aforo no puede bajar por debajo de lo reservado.
    const buyer = await createUser();
    try {
      await reserveAs(buyer, slug, 3);
      await page.reload();
      const fila = page.getByRole("form", { name: "Tanda Tanda 1" });
      await expect(fila.getByText("3 retenidas de 5")).toBeVisible();
      await fila.getByLabel("Cupo").fill("2");
      await fila.getByRole("button", { name: "Guardar tanda" }).click();
      await expect(fila.getByRole("alert").filter({ hasText: "ya están reservadas" })).toBeVisible({ timeout: 15000 });
      await fila.getByLabel("Cupo").fill("10");
      await fila.getByRole("button", { name: "Guardar tanda" }).click();
      await expect(fila.getByText("Tanda guardada.")).toBeVisible({ timeout: 15000 });
      // Una tanda con pedidos no se borra.
      await fila.getByRole("button", { name: "Borrar tanda" }).click();
      await expect(fila.getByRole("alert").filter({ hasText: "ya tiene pedidos" })).toBeVisible({ timeout: 15000 });
    } finally {
      await deleteUser(buyer.id);
    }
    await anon.context().close();
  });

  test("el enlace repetido se rechaza con un mensaje claro", async ({ page }) => {
    await loginStaffUI(page, admin, "/admin/eventos/nuevo");
    await page.getByLabel("Título").fill("Otra noche");
    await page.getByLabel("Enlace (slug)").fill("noche-de-salsa-y-bachata"); // ya existe en la semilla
    await page.getByLabel("Fecha y hora (Córdoba)").fill("2027-04-10T22:00");
    await page.getByRole("button", { name: "Crear borrador" }).click();
    await expect(page.getByRole("alert").filter({ hasText: "Ya existe un evento con ese enlace" })).toBeVisible({ timeout: 15000 });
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

  test("el listado de eventos muestra borradores y publicados con su estado", async ({ page }) => {
    await loginStaffUI(page, admin, "/admin/eventos");
    await expect(page.getByText("Borrador sin publicar")).toBeVisible();
    await expect(page.getByRole("link", { name: /Noche de Salsa y Bachata/ })).toContainText("Publicado");
  });
});
