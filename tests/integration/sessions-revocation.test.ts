import { afterAll, describe, expect, it } from "vitest";
import { adminClient, clientAs, createTestEvent, createUser, deleteUser, dropTestEvent, type TestUser } from "../helpers/local";

// F06 · «revisar caducidad de sesiones y revocación del staff» (CALIDAD-Y-DESPLIEGUE.md).
// Los roles viven en la base (no en el JWT): quitar el rol corta el acceso aunque la sesión siga vigente.
const users: TestUser[] = [];
const events: string[] = [];
afterAll(async () => {
  await Promise.all(events.map(dropTestEvent));
  await Promise.all(users.map((u) => deleteUser(u.id)));
}, 60_000);

describe("revocación del personal", () => {
  it("al quitar el rol de pagos, la MISMA sesión pierde el acceso de inmediato", async () => {
    const payer = await createUser({ role: "payments" });
    users.push(payer);
    const db = await clientAs(payer);

    const before = await db.rpc("conciliation_queue");
    expect(before.error).toBeNull();

    const del = await adminClient().from("staff_roles").delete().eq("user_id", payer.id);
    expect(del.error).toBeNull();

    const after = await db.rpc("conciliation_queue");
    expect(after.error).not.toBeNull();
    const roles = await db.from("staff_roles").select("role");
    expect(roles.data ?? []).toHaveLength(0);
  });

  it("al quitar el rol de puerta, la MISMA sesión ya no puede validar tickets", async () => {
    const T = await createTestEvent({ quota: 5 });
    events.push(T.eventId);
    const door = await createUser({ role: "door", eventSlug: T.slug });
    users.push(door);
    const db = await clientAs(door);

    const ok = await db.rpc("door_stats", { p_event_id: T.eventId });
    expect(ok.error).toBeNull();

    await adminClient().from("staff_roles").delete().eq("user_id", door.id);

    const denied = await db.rpc("door_stats", { p_event_id: T.eventId });
    expect(denied.error).not.toBeNull();
  });

  it("un rol de puerta de un evento no sirve en otro", async () => {
    const A = await createTestEvent({ quota: 5 });
    const B = await createTestEvent({ quota: 5 });
    events.push(A.eventId, B.eventId);
    const door = await createUser({ role: "door", eventSlug: A.slug });
    users.push(door);
    const db = await clientAs(door);
    expect((await db.rpc("door_stats", { p_event_id: A.eventId })).error).toBeNull();
    expect((await db.rpc("door_stats", { p_event_id: B.eventId })).error).not.toBeNull();
  });
});

describe("cierre de sesión y vencimiento", () => {
  it("cerrar sesión globalmente invalida el refresh token", async () => {
    const u = await createUser();
    users.push(u);
    const db = await clientAs(u);
    const { data } = await db.auth.getSession();
    const refresh = data.session?.refresh_token;
    expect(refresh).toBeTruthy();

    const out = await db.auth.signOut({ scope: "global" });
    expect(out.error).toBeNull();

    const retry = await db.auth.refreshSession({ refresh_token: refresh! });
    expect(retry.error).not.toBeNull();
  });

  it("la baja de personal: sin rol y con sesión cerrada desde el servidor, no queda acceso", async () => {
    const u = await createUser({ role: "payments" });
    users.push(u);
    const db = await clientAs(u);
    const { data } = await db.auth.getSession();
    const { access_token, refresh_token } = data.session!;
    await adminClient().from("staff_roles").delete().eq("user_id", u.id);
    const out = await adminClient().auth.admin.signOut(access_token, "global");
    expect(out.error).toBeNull();
    expect((await db.auth.refreshSession({ refresh_token })).error).not.toBeNull();
    expect((await db.rpc("conciliation_queue")).error).not.toBeNull();
  });
});
