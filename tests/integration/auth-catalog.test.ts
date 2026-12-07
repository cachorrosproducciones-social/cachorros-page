import { randomUUID } from "node:crypto";
import { afterAll, describe, expect, it } from "vitest";
import { adminClient, anonClient, createUser, deleteUser, mailCount, PASSWORD, waitForMailLink, type TestUser } from "../helpers/local";

// Integración contra el stack LOCAL real (Auth + PostgREST + Postgres). Requiere `npm run stack:up`.
const created: string[] = [];
afterAll(async () => { await Promise.all(created.map(deleteUser)); });

describe("catálogo vía API pública (RLS real)", () => {
  it("anónimo ve la agenda pública y nunca el borrador", async () => {
    const { data, error } = await anonClient().from("agenda").select("slug, sale_status");
    expect(error).toBeNull();
    const slugs = (data ?? []).map((r) => r.slug);
    expect(slugs).toContain("noche-de-salsa-y-bachata");
    expect(slugs).not.toContain("borrador-no-publico");
  });

  it("estados derivados de fechas y cupo", async () => {
    const { data } = await anonClient().from("agenda").select("slug, sale_status");
    const by = Object.fromEntries((data ?? []).map((r) => [r.slug, r.sale_status]));
    expect(by["noche-de-salsa-y-bachata"]).toBe("a_la_venta");
    expect(by["fusion-de-fin-de-ano"]).toBe("proximamente");
    expect(by["bachata-sensual"]).toBe("agotado");
    expect(by["siete-anos"]).toBe("finalizado");
  });

  it("anónimo no puede escribir en el catálogo", async () => {
    const { error } = await anonClient().from("events").update({ title: "Hackeado" }).eq("slug", "noche-de-salsa-y-bachata");
    // Sin privilegio de UPDATE para anon: error de permisos (no un 0 filas silencioso).
    expect(error).not.toBeNull();
  });

  it("anónimo no puede leer perfiles, aceptaciones ni roles", async () => {
    const db = anonClient();
    expect((await db.from("profiles").select("*")).error).not.toBeNull();
    expect((await db.from("acceptances").select("*")).error).not.toBeNull();
    const roles = await db.from("staff_roles").select("*");
    expect(roles.data ?? []).toHaveLength(0);
  });
});

describe("registro con aceptación versionada (REQ-02)", () => {
  it("el alta con versiones vigentes crea perfil y aceptaciones; el correo de confirmación llega y habilita el ingreso", async () => {
    const admin = adminClient();
    const [{ data: priv }, { data: terms }] = await Promise.all([admin.rpc("current_legal_version", { p_kind: "privacy" }), admin.rpc("current_legal_version", { p_kind: "terms" })]);
    const email = `reg-${randomUUID().slice(0, 8)}@example.test`;

    // Flujo implícito: el enlace del correo trae la sesión en el fragmento, sin cookies de navegador.
    const db = anonClient();
    const { data, error } = await db.auth.signUp({ email, password: PASSWORD, options: { data: { full_name: "Registro Prueba", accepted_privacy_version: priv, accepted_terms_version: terms } } });
    expect(error).toBeNull();
    const id = data.user!.id;
    created.push(id);

    const { data: profile } = await admin.from("profiles").select("full_name").eq("id", id).single();
    expect(profile?.full_name).toBe("Registro Prueba");
    const { data: acc } = await admin.from("acceptances").select("kind, version, accepted_at").eq("user_id", id);
    expect(acc).toHaveLength(2);
    expect(acc!.every((a) => Date.now() - new Date(a.accepted_at).getTime() < 60_000)).toBe(true);

    // Sin confirmar el correo no se puede ingresar.
    const before = await anonClient().auth.signInWithPassword({ email, password: PASSWORD });
    expect(before.error?.message).toMatch(/not confirmed/i);

    // Confirmación: se abre el enlace del correo capturado.
    const link = await waitForMailLink(email);
    const res = await fetch(link, { redirect: "manual" });
    expect([302, 303]).toContain(res.status);

    const after = await anonClient().auth.signInWithPassword({ email, password: PASSWORD });
    expect(after.error).toBeNull();
    expect(after.data.user?.email_confirmed_at).toBeTruthy();
  });

  it("declarar una versión desactualizada rechaza el alta completa", async () => {
    const email = `stale-${randomUUID().slice(0, 8)}@example.test`;
    const { error } = await anonClient().auth.signUp({ email, password: PASSWORD, options: { data: { full_name: "Versión Vieja", accepted_privacy_version: "inexistente", accepted_terms_version: "inexistente" } } });
    expect(error).not.toBeNull();
    const { data } = await adminClient().from("profiles").select("id").eq("full_name", "Versión Vieja");
    expect(data ?? []).toHaveLength(0);
  });

  it("registrar un correo ya existente no crea otra cuenta ni manda otro correo (la UI lo neutraliza)", async () => {
    const u = await createUser();
    created.push(u.id);
    const { error } = await anonClient().auth.signUp({ email: u.email, password: PASSWORD, options: { data: { full_name: "Otra Persona" } } });
    // La API lo informa con un código estable; RegisterForm muestra el mismo mensaje que para un alta nueva.
    expect(error?.code).toBe("user_already_exists");
    expect(await mailCount(u.email)).toBe(0);
    const { data } = await adminClient().from("profiles").select("full_name").eq("id", u.id).single();
    expect(data?.full_name).toBe("Persona de Prueba");
  });
});

describe("aislamiento entre personas (REQ-02, T07)", () => {
  let a: TestUser, b: TestUser;

  it("A no ve ni modifica datos de B", async () => {
    a = await createUser({ name: "Persona A" });
    b = await createUser({ name: "Persona B" });
    created.push(a.id, b.id);

    const dbA = anonClient();
    const login = await dbA.auth.signInWithPassword({ email: a.email, password: a.password });
    expect(login.error).toBeNull();

    const profiles = await dbA.from("profiles").select("id, full_name");
    expect(profiles.data).toHaveLength(1);
    expect(profiles.data![0]!.id).toBe(a.id);

    const acc = await dbA.from("acceptances").select("user_id");
    expect(acc.data!.every((r) => r.user_id === a.id)).toBe(true);

    await dbA.from("profiles").update({ full_name: "Hackeada" }).eq("id", b.id);
    const { data: still } = await adminClient().from("profiles").select("full_name").eq("id", b.id).single();
    expect(still?.full_name).toBe("Persona B");

    // Nadie se autoasigna un rol.
    const role = await dbA.from("staff_roles").insert({ user_id: a.id, role: "admin" });
    expect(role.error).not.toBeNull();

    // Ni acepta a nombre de otra persona.
    const spoof = await dbA.from("acceptances").insert({ user_id: b.id, kind: "privacy", version: "2026-11-borrador" });
    expect(spoof.error).not.toBeNull();
  });

  it("la finalización de la aceptación es reintentable e idempotente", async () => {
    const c = await createUser({ accepted: false });
    created.push(c.id);
    const db = anonClient();
    await db.auth.signInWithPassword({ email: c.email, password: c.password });
    expect((await db.rpc("has_current_acceptance")).data).toBe(false);
    expect((await db.rpc("accept_current_legal")).error).toBeNull();
    expect((await db.rpc("accept_current_legal")).error).toBeNull();
    expect((await db.rpc("has_current_acceptance")).data).toBe(true);
    const { data } = await adminClient().from("acceptances").select("id").eq("user_id", c.id);
    expect(data).toHaveLength(2);
  });
});
