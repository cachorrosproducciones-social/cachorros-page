import { expect, test } from "@playwright/test";
import { adminClient, anonClient, clientAs, confirmedOrder, createTestEvent, createUser, deleteUser, dropTestEvent } from "../helpers/local";
import { loginStaffUI } from "./helpers";

test("puerta ingresa sin correo, escanea solo su evento y pierde la sesión al desactivar el acceso", async ({ page, browser }) => {
  const admin = await createUser({ role: "admin" });
  const buyer = await createUser();
  const own = await createTestEvent({ quota: 4 });
  const other = await createTestEvent({ quota: 4 });
  const adminDb = await clientAs(admin);
  let configured = false;
  try {
    const previous = await adminDb.rpc("door_station_assignment");
    expect(previous.error).toBeNull();
    expect(previous.data, "La prueba necesita que la estación local esté desactivada").toBeNull();
    await adminClient().from("events").update({ starts_at: new Date(Date.now() + 3600_000).toISOString() }).in("id", [own.eventId, other.eventId]);
    const { data: otherEvent } = await adminClient().from("events").select("code").eq("id", other.eventId).single();
    const order = await confirmedOrder(buyer, admin, { slug: own.slug, quantity: 1 });
    const outside = await confirmedOrder(buyer, admin, { slug: other.slug, quantity: 1 });
    expect((await anonClient().rpc("door_station_password")).error?.code).toBe("42501");
    expect((await (await clientAs(buyer)).rpc("configure_door_station")).error?.code).toBe("42501");

    await loginStaffUI(page, admin, "/admin/puerta");
    const password = "Prueba-local-Puerta-2026!";
    await page.getByLabel("Fecha habilitada").selectOption(own.eventId);
    await page.getByLabel("Nueva clave de Puerta").fill(password);
    await page.getByRole("button", { name: "Guardar acceso" }).click();
    await expect(page.getByText("Acceso de Puerta habilitado", { exact: true })).toBeVisible();
    configured = true;

    const context = await browser.newContext();
    try {
      const station = await context.newPage();
      const errors: string[] = [];
      station.on("pageerror", (error) => errors.push(error.message));
      await station.goto("/puerta");
      const login = async (key: string) => {
        await station.getByLabel("Usuario o correo electrónico").fill("puerta");
        await station.getByLabel("Contraseña").fill(key);
        await station.getByRole("button", { name: "Ingresar a la puerta" }).click();
      };
      await login("Clave-local-incorrecta");
      await expect(station.getByRole("alert").filter({ hasText: "Los datos no coinciden" })).toBeVisible();
      await login(password);
      await expect(station.getByRole("heading", { name: `Puerta · Evento de prueba ${own.slug}` })).toBeVisible();
      const cookie = (await context.cookies()).find((entry) => entry.name === "cachorros-door-session");
      expect(cookie?.httpOnly).toBe(true);
      expect(cookie?.path).toBe("/puerta");
      expect(await station.getByLabel("Evento", { exact: true }).locator("option").count()).toBe(1);
      expect((await station.goto(`/puerta?evento=${otherEvent!.code}`))?.status()).toBe(404);
      await station.goto("/admin");
      await expect(station).toHaveURL(/\/admin\/ingresar/);
      await station.goto("/puerta");
      // la estación solo escanea: ve el acceso al escáner y no la lista de compradores
      await expect(station.getByRole("link", { name: /Escanear entradas/ })).toBeVisible();
      await expect(station.getByRole("link", { name: /Lista de entradas/ })).toHaveCount(0);
      await station.goto("/puerta/lista");
      await expect(station).toHaveURL(/\/puerta$/);
      await station.getByRole("link", { name: /Escanear entradas/ }).click();
      await expect(station).toHaveURL(/\/puerta\/escanear/);

      const scan = async (code: string, outcome: string) => {
        const field = station.getByLabel("Código de la entrada");
        if (!(await field.isVisible())) await station.getByRole("button", { name: "Escribir código a mano" }).click();
        await field.fill(code);
        await station.getByRole("button", { name: "Validar", exact: true }).click();
        await expect(station.getByRole("heading", { level: 1, name: outcome })).toBeVisible();
      };
      await scan(outside.tickets[0]!.code, "No puede pasar");
      await station.getByRole("button", { name: "Siguiente" }).click();
      await scan(order.tickets[0]!.code, "Puede pasar");
      await station.getByRole("button", { name: "Siguiente" }).click();
      await expect(station.getByRole("status", { name: "Ingresaron 1 de 1" })).toBeVisible();
      await scan(order.tickets[0]!.code, "Entrada ya usada");
      const { data: scans } = await adminClient().from("scans").select("station_username, operator_id").eq("event_id", own.eventId);
      expect(scans).toHaveLength(3);
      expect(scans?.every((row) => row.station_username === "puerta" && !row.operator_id)).toBe(true);

      await station.getByRole("button", { name: "Siguiente" }).click();
      await station.getByRole("link", { name: "Salir" }).click();
      await station.getByRole("button", { name: "Cerrar sesión" }).click();
      await expect(station.getByLabel("Usuario o correo electrónico")).toBeVisible();
      expect((await context.cookies()).some((entry) => entry.name === "cachorros-door-session")).toBe(false);
      await login(password);
      await station.getByRole("link", { name: /Escanear entradas/ }).click();
      await expect(station.getByRole("region", { name: "Escáner de entradas" })).toBeVisible();
      await page.getByRole("button", { name: "Desactivar acceso" }).click();
      await expect(page.getByText("Acceso de Puerta desactivado", { exact: true })).toBeVisible();
      await scan(order.tickets[0]!.code, "No se pudo validar");
      await station.reload();
      await expect(station.getByLabel("Usuario o correo electrónico")).toBeVisible();
      expect(errors).toEqual([]);
    } finally {
      await context.close();
    }
  } finally {
    if (configured) await adminDb.rpc("configure_door_station");
    await dropTestEvent(own.eventId);
    await dropTestEvent(other.eventId);
    await Promise.all([deleteUser(buyer.id), deleteUser(admin.id)]);
  }
});
