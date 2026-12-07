import { afterAll, describe, expect, it } from "vitest";
import { adminClient, clientAs, confirmedOrder, createTestEvent, createUser, deleteUser, dropTestEvent, type TestUser } from "../helpers/local";

// T05/T06 · emisión y puerta con CONEXIONES INDEPENDIENTES (cada escáner es una sesión HTTP distinta hacia Postgres).
const users: TestUser[] = [];
const events: string[] = [];
afterAll(async () => {
  await Promise.all(events.map(dropTestEvent));
  await Promise.all(users.map((u) => deleteUser(u.id)));
}, 90_000);

async function setup(opts: { quantity: number; scanners: number }) {
  const T = await createTestEvent({ quota: 20 });
  events.push(T.eventId);
  const [buyer, payer, ...doors] = await Promise.all([
    createUser(), createUser({ role: "payments" }),
    ...Array.from({ length: opts.scanners }, () => createUser({ role: "door", eventSlug: T.slug })),
  ]);
  users.push(buyer!, payer!, ...doors);
  const order = await confirmedOrder(buyer!, payer!, { slug: T.slug, quantity: opts.quantity });
  const scanners = await Promise.all(doors.map((d) => clientAs(d)));
  return { T, order, scanners, buyer: buyer! };
}

describe("emisión (REQ-06)", () => {
  it("confirmar emite exactamente un ticket por unidad, con códigos opacos y únicos", async () => {
    const { order } = await setup({ quantity: 4, scanners: 1 });
    expect(order.tickets).toHaveLength(4);
    expect(order.tickets.map((t) => t.seq)).toEqual([1, 2, 3, 4]);
    expect(new Set(order.tickets.map((t) => t.code)).size).toBe(4);
    for (const t of order.tickets) expect(t.code).toMatch(/^T[0-9a-f]{32}$/);
  }, 60_000);

  it("el titular ve sus tickets y nadie más", async () => {
    const { order, buyer } = await setup({ quantity: 2, scanners: 1 });
    const other = await createUser();
    users.push(other);
    expect((await (await clientAs(buyer)).from("tickets").select("id")).data).toHaveLength(order.tickets.length);
    expect((await (await clientAs(other)).from("tickets").select("id")).data).toHaveLength(0);
  }, 60_000);
});

describe("ingreso único (REQ-07)", () => {
  it("diez escáneres leen el MISMO QR a la vez: un solo ingreso aceptado, el resto «ya usado»", async () => {
    const { T, order, scanners } = await setup({ quantity: 1, scanners: 10 });
    const code = order.tickets[0]!.code;
    const results = await Promise.all(scanners.map((db) => db.rpc("validate_ticket", { p_event_id: T.eventId, p_code: code })));
    expect(results.every((r) => !r.error)).toBe(true);
    const outcomes = results.map((r) => r.data![0]!.outcome);
    expect(outcomes.filter((o) => o === "aceptado")).toHaveLength(1);
    expect(outcomes.filter((o) => o === "ya_usado")).toHaveLength(9);
    const { data } = await adminClient().from("scans").select("id").eq("ticket_id", order.tickets[0]!.id).eq("result", "aceptado");
    expect(data).toHaveLength(1);
  }, 90_000);

  it("varios tickets y varios escáneres cruzados: tantos ingresos como tickets, ni uno más", async () => {
    const { T, order, scanners } = await setup({ quantity: 5, scanners: 6 });
    const jobs = scanners.flatMap((db) => order.tickets.map((t) => db.rpc("validate_ticket", { p_event_id: T.eventId, p_code: t.code })));
    const results = await Promise.all(jobs);
    expect(results.every((r) => !r.error)).toBe(true);
    const accepted = results.filter((r) => r.data![0]!.outcome === "aceptado").length;
    expect(accepted).toBe(5);
    const { data } = await adminClient().from("scans").select("ticket_id").eq("event_id", T.eventId).eq("result", "aceptado");
    expect(new Set(data!.map((s) => s.ticket_id)).size).toBe(5);
    const stats = await scanners[0]!.rpc("door_stats", { p_event_id: T.eventId });
    expect(stats.data![0]).toEqual({ entered_n: 5, total_n: 5 });
  }, 90_000);

  it("QR inválido, de otro evento, anulado y operador sin permiso", async () => {
    const { T, order, scanners } = await setup({ quantity: 2, scanners: 2 });
    const other = await createTestEvent({ quota: 5 });
    events.push(other.eventId);
    const door = scanners[0]!;
    expect((await door.rpc("validate_ticket", { p_event_id: T.eventId, p_code: "T" + "0".repeat(32) })).data![0]!.outcome).toBe("invalido");
    // Un operador asignado solo a T no puede validar en otro evento.
    expect((await door.rpc("validate_ticket", { p_event_id: other.eventId, p_code: order.tickets[0]!.code })).error?.message).toContain("sin_permiso");

    // Ticket anulado por la administración (la plataforma no tiene devoluciones: se anula por el canal administrativo).
    await adminClient().from("tickets").update({ status: "anulado", voided_at: new Date().toISOString(), void_reason: "Prueba" }).eq("id", order.tickets[1]!.id);
    // Y nadie, ni el personal de pagos, puede devolver pedidos por la API.
    const payer = await createUser({ role: "payments" });
    users.push(payer);
    expect((await (await clientAs(payer)).rpc("refund_order", { p_order_id: order.id, p_reason: "Devolución de prueba" })).error?.code).toBe("42501");
    expect((await door.rpc("validate_ticket", { p_event_id: T.eventId, p_code: order.tickets[1]!.code })).data![0]!.outcome).toBe("anulado");

    // Un comprador sin rol no valida.
    const buyer = await createUser();
    users.push(buyer);
    expect((await (await clientAs(buyer)).rpc("validate_ticket", { p_event_id: T.eventId, p_code: order.tickets[0]!.code })).error).not.toBeNull();
  }, 90_000);
});
