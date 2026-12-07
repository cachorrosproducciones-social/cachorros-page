import { afterAll, describe, expect, it } from "vitest";
import { anonClient, clientAs, createUser, deleteUser, type TestUser } from "../helpers/local";

// F08 · el panel no puede saltearse desde la API pública: la base y el bucket mandan, no la pantalla.
const users: TestUser[] = [];
afterAll(async () => { await Promise.all(users.map((u) => deleteUser(u.id))); }, 60_000);

const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x49, 0x45, 0x4e, 0x44, 0xae, 0x42, 0x60, 0x82]);

describe("ajustes del sitio vía API pública (RLS real)", () => {
  it("cualquiera lee los ajustes públicos, pero no el id interno de quien los editó", async () => {
    const anon = anonClient();
    const ok = await anon.from("site_settings").select("theme, hero_title, whatsapp_number").maybeSingle();
    expect(ok.error).toBeNull();
    expect(ok.data?.theme).toBeTruthy();
    const leak = await anon.from("site_settings").select("updated_by").maybeSingle();
    expect(leak.error).not.toBeNull(); // privilegio por columna
    const star = await anon.from("site_settings").select("*").maybeSingle();
    expect(star.error).not.toBeNull(); // «*» incluiría la columna restringida
  });

  it("nadie escribe ajustes directamente: ni anónimo, ni comprador, ni pagos, ni siquiera el admin (solo por la función)", async () => {
    const [buyer, payer, admin] = await Promise.all([createUser(), createUser({ role: "payments" }), createUser({ role: "admin" })]);
    users.push(buyer, payer, admin);
    expect((await anonClient().from("site_settings").update({ theme: "dorado" }).eq("id", true)).error).not.toBeNull();
    for (const u of [buyer, payer, admin]) {
      const db = await clientAs(u);
      expect((await db.from("site_settings").update({ theme: "dorado" }).eq("id", true).select()).data ?? []).toHaveLength(0);
      expect((await db.from("site_settings").insert({ id: false } as never)).error).not.toBeNull();
      expect((await db.from("site_settings").delete().eq("id", true)).error).not.toBeNull();
    }
    const anonTheme = await anonClient().from("site_settings").select("theme").single();
    expect(anonTheme.data?.theme).not.toBe("dorado");
  });
});

describe("bucket público de imágenes: lectura pública, escritura solo del servidor", () => {
  it("ni anónimos, ni compradores, ni el propio admin suben, listan o borran con su sesión", async () => {
    const [buyer, admin] = await Promise.all([createUser(), createUser({ role: "admin" })]);
    users.push(buyer, admin);
    const path = `uploads/intento-${Date.now()}.png`;
    for (const db of [anonClient(), await clientAs(buyer), await clientAs(admin)]) {
      const up = await db.storage.from("site-media").upload(path, PNG, { contentType: "image/png" });
      expect(up.error, "subir").not.toBeNull();
      const list = await db.storage.from("site-media").list("uploads");
      expect(list.data ?? [], "listar").toHaveLength(0);
      const del = await db.storage.from("site-media").remove([path]);
      expect(del.data ?? [], "borrar").toHaveLength(0);
    }
  });

  it("la biblioteca (tabla) solo la ve el admin y solo se registra por la función con rol admin", async () => {
    const [buyer, payer, admin] = await Promise.all([createUser(), createUser({ role: "payments" }), createUser({ role: "admin" })]);
    users.push(buyer, payer, admin);
    for (const u of [buyer, payer]) {
      const db = await clientAs(u);
      expect((await db.rpc("admin_register_media", { p_path: "uploads/x.png", p_alt: "Intento", p_mime_type: "image/png", p_size_bytes: 10 })).error?.code).toBe("42501");
      expect((await db.from("site_media").select("id")).data ?? []).toHaveLength(0);
    }
    const adm = await clientAs(admin);
    expect((await adm.from("site_media").insert({ path: "uploads/y.png", alt: "Directo", mime_type: "image/png", size_bytes: 10 } as never)).error).not.toBeNull(); // sin escritura directa
    // tipo no permitido en la base
    expect((await adm.rpc("admin_register_media", { p_path: "uploads/z.png", p_alt: "Tipo malo", p_mime_type: "application/pdf", p_size_bytes: 10 })).error?.code).toBe("23514");
  });

  it("las funciones de administración rechazan a quien no es admin (usuarios, entradas, roles, resumen)", async () => {
    const [buyer, payer] = await Promise.all([createUser(), createUser({ role: "payments" })]);
    users.push(buyer, payer);
    for (const u of [buyer, payer]) {
      const db = await clientAs(u);
      for (const call of [db.rpc("admin_list_users"), db.rpc("admin_sold_tickets"), db.rpc("admin_overview"), db.rpc("admin_set_staff_role", { p_user: u.id, p_role: "admin", p_event: null as never, p_grant: true })]) {
        expect((await call).error?.code).toBe("42501");
      }
    }
    expect((await anonClient().rpc("admin_overview")).error).not.toBeNull();
  });
});
