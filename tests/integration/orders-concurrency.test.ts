import { randomUUID } from "node:crypto";
import { afterAll, describe, expect, it } from "vitest";
import { adminClient, anonClient, clientAs, createTestEvent, createUser, deleteUser, dropTestEvent, localEnv, type TestUser } from "../helpers/local";

// T03 · carreras con CONEXIONES INDEPENDIENTES: cada persona tiene su propia sesión HTTP hacia PostgREST/Postgres.
const users: TestUser[] = [];
const events: string[] = [];
afterAll(async () => {
  await Promise.all(events.map(dropTestEvent));
  await Promise.all(users.map((u) => deleteUser(u.id)));
}, 60_000);

const mkUsers = async (n: number) => {
  const list = await Promise.all(Array.from({ length: n }, () => createUser()));
  users.push(...list);
  return list;
};
const items = (batchId: string, quantity: number) => [{ batch_id: batchId, quantity }];

describe("sin sobreventa", () => {
  it("N personas reservan a la vez por M cupos: gana exactamente M y el resto recibe «sin cupo»", async () => {
    const T = await createTestEvent({ quota: 3 });
    events.push(T.eventId);
    const people = await mkUsers(8);
    const clients = await Promise.all(people.map(clientAs));

    const results = await Promise.all(clients.map((db) => db.rpc("reserve_tickets", { p_event_id: T.eventId, p_items: items(T.batches[0]!, 1), p_idempotency_key: randomUUID() })));
    const ok = results.filter((r) => !r.error);
    const failed = results.filter((r) => r.error);
    expect(ok).toHaveLength(3);
    expect(failed).toHaveLength(5);
    expect(failed.every((r) => r.error!.message.includes("sin_cupo"))).toBe(true);

    const { data: held } = await adminClient().from("order_items").select("quantity").eq("batch_id", T.batches[0]!);
    expect(held!.reduce((n, r) => n + r.quantity, 0)).toBe(3);
    expect((await anonClient().rpc("batch_available", { p_batch: T.batches[0]! })).data).toBe(0);
  }, 60_000);

  it("el último cupo con pedidos de distinta cantidad nunca se pasa", async () => {
    const T = await createTestEvent({ quota: 5 });
    events.push(T.eventId);
    const people = await mkUsers(6);
    const clients = await Promise.all(people.map(clientAs));
    const qtys = [3, 2, 2, 1, 4, 1];
    const results = await Promise.all(clients.map((db, i) => db.rpc("reserve_tickets", { p_event_id: T.eventId, p_items: items(T.batches[0]!, qtys[i]!), p_idempotency_key: randomUUID() })));
    const { data: rows } = await adminClient().from("order_items").select("quantity").eq("batch_id", T.batches[0]!);
    const total = rows!.reduce((n, r) => n + r.quantity, 0);
    expect(total).toBeLessThanOrEqual(5);
    expect(results.filter((r) => !r.error).length).toBe(rows!.length);
    for (const r of results.filter((x) => x.error)) expect(r.error!.message).toContain("sin_cupo");
  }, 60_000);

  it("el mismo envío repetido en paralelo (misma clave) crea un solo pedido y devuelve el mismo", async () => {
    const T = await createTestEvent({ quota: 10 });
    events.push(T.eventId);
    const [u] = await mkUsers(1);
    const db = await clientAs(u!);
    const key = randomUUID();
    const results = await Promise.all(Array.from({ length: 6 }, () => db.rpc("reserve_tickets", { p_event_id: T.eventId, p_items: items(T.batches[0]!, 2), p_idempotency_key: key })));
    expect(results.every((r) => !r.error)).toBe(true);
    expect(new Set(results.map((r) => r.data)).size).toBe(1);
    const { data: orders } = await adminClient().from("orders").select("id").eq("event_id", T.eventId);
    expect(orders).toHaveLength(1);
    const { data: rows } = await adminClient().from("order_items").select("quantity").eq("batch_id", T.batches[0]!);
    expect(rows!.reduce((n, r) => n + r.quantity, 0)).toBe(2);
  }, 60_000);

  it("reservas que abarcan varias tandas en orden opuesto no se bloquean entre sí (orden estable de bloqueo)", async () => {
    const T = await createTestEvent({ quota: 4, batches: 2 });
    events.push(T.eventId);
    const people = await mkUsers(6);
    const clients = await Promise.all(people.map(clientAs));
    const [a, b] = T.batches as [string, string];
    const results = await Promise.all(
      clients.map((db, i) => db.rpc("reserve_tickets", { p_event_id: T.eventId, p_items: i % 2 === 0 ? [{ batch_id: a, quantity: 1 }, { batch_id: b, quantity: 1 }] : [{ batch_id: b, quantity: 1 }, { batch_id: a, quantity: 1 }], p_idempotency_key: randomUUID() })),
    );
    // Sin interbloqueos: todo error es «sin cupo», nunca deadlock/timeout.
    for (const r of results.filter((x) => x.error)) expect(r.error!.message).toContain("sin_cupo");
    expect(results.filter((r) => !r.error).length).toBe(4); // 6 pedidos de 2 entradas sobre 4+4 cupos
  }, 60_000);
});

describe("vencimiento y liberación", () => {
  it("una reserva vencida libera el cupo y se marca «vencido» una sola vez", async () => {
    const T = await createTestEvent({ quota: 1 });
    events.push(T.eventId);
    const [a, b] = await mkUsers(2);
    const dbA = await clientAs(a!);
    const dbB = await clientAs(b!);
    const first = await dbA.rpc("reserve_tickets", { p_event_id: T.eventId, p_items: items(T.batches[0]!, 1), p_idempotency_key: randomUUID() });
    expect(first.error).toBeNull();
    expect((await dbB.rpc("reserve_tickets", { p_event_id: T.eventId, p_items: items(T.batches[0]!, 1), p_idempotency_key: randomUUID() })).error?.message).toContain("sin_cupo");

    await adminClient().from("orders").update({ expires_at: new Date(Date.now() - 60_000).toISOString() }).eq("id", first.data!);
    expect((await dbB.rpc("reserve_tickets", { p_event_id: T.eventId, p_items: items(T.batches[0]!, 1), p_idempotency_key: randomUUID() })).error).toBeNull(); // B toma el cupo liberado

    const [x, y] = await Promise.all([dbA.rpc("expire_stale_orders"), dbB.rpc("expire_stale_orders")]);
    expect((x.data ?? 0) + (y.data ?? 0)).toBeGreaterThanOrEqual(1);
    const again = await dbA.rpc("expire_stale_orders");
    expect(again.data).toBe(0); // ya no hay nada que liberar: una sola vez
    const { data: o } = await adminClient().from("orders").select("status").eq("id", first.data!).single();
    expect(o!.status).toBe("vencido");
  }, 60_000);
});

describe("bucket privado de comprobantes", () => {
  it("anónimo y comprador no leen, listan ni suben directamente", async () => {
    const [u] = await mkUsers(1);
    const anon = anonClient();
    expect((await anon.storage.from("comprobantes").list()).data ?? []).toHaveLength(0);
    expect((await anon.storage.from("comprobantes").createSignedUrl("x/y.png", 60)).error).not.toBeNull();
    const dbU = await clientAs(u!);
    const up = await dbU.storage.from("comprobantes").upload(`${u!.id}/directo.png`, new Uint8Array([1, 2, 3]), { contentType: "image/png" });
    expect(up.error).not.toBeNull(); // sin políticas de Storage: solo el servidor sube
    const res = await fetch(`${localEnv().apiUrl}/storage/v1/object/public/comprobantes/cualquiera.png`);
    expect([400, 404]).toContain(res.status); // el bucket no es público
  });

  it("el bucket está configurado como privado, con tope de 5 MiB y solo JPEG, PNG y PDF", async () => {
    const { data } = await adminClient().storage.getBucket("comprobantes");
    expect(data?.public).toBe(false);
    expect(data?.file_size_limit).toBe(5242880);
    expect([...(data?.allowed_mime_types ?? [])].sort()).toEqual(["application/pdf", "image/jpeg", "image/png"]);
  });
});
