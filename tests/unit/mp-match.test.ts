import { describe, expect, it } from "vitest";
import { canonicalId, incoming, matchAll, sameOperation, type MpPayment, type PendingCheck } from "@/lib/mercadopago/match";

const payment = (over: Partial<MpPayment> = {}): MpPayment => ({
  id: 100000000001, status: "approved", operation_type: "money_transfer", currency_id: "ARS", transaction_amount: 13000,
  date_approved: "2026-12-14T15:05:00.000-03:00", collector_id: 42, ...over,
});
const order = (over: Partial<PendingCheck> = {}): PendingCheck => ({ orderId: "o1", totalCents: 1_300_000, createdAt: "2026-12-14T18:00:00.000Z", operationIds: ["100000000001"], ...over });
const run = (pending: PendingCheck[], payments: MpPayment[], used: string[] = []) => matchAll(pending, payments, new Set(used));

describe("comparación de identificadores", () => {
  it("ignora formato, ceros a la izquierda y las confusiones O/0 e I/1", () => {
    expect(canonicalId("0000-0031 32")).toBe("3132");
    expect(sameOperation("OVIJXON1L7XW", "0V1JX0N1L7XW")).toBe(true);
  });

  it("tolera 2 caracteres mal leídos solo en códigos largos con letras", () => {
    expect(sameOperation("ABCDEF123456GHI789JKLM", "ABCDEF12E456GHI7B9JKLM")).toBe(true);
    expect(sameOperation("100000000001", "100000000002")).toBe(false);
    expect(sameOperation("123456789012345678", "123456789012345679")).toBe(false);
    expect(sameOperation("12345", "12345")).toBe(false);
  });
});

describe("pagos entrantes", () => {
  it("solo aprobados, en pesos, recibidos por la cuenta", () => {
    const ok = payment();
    const rest = [payment({ status: "pending" }), payment({ currency_id: "USD" }), payment({ collector_id: 7 }), payment({ operation_type: "regular_payment" }), payment({ date_approved: null })];
    expect(incoming([ok, ...rest], "42")).toEqual([ok]);
  });
});

describe("matchAll", () => {
  it("confirma con número, importe exacto y fecha posterior", () => {
    expect(run([order()], [payment()])[0]).toMatchObject({ kind: "confirmar", payment: { id: "100000000001", amountCents: 1_300_000 } });
  });

  it("encuentra el número en los identificadores de la transferencia", () => {
    const p = payment({ id: 5, point_of_interaction: { transaction_data: { e2e_id: "ABCDEF123456GHI789JKLM" } } });
    expect(run([order({ operationIds: ["ABCDEF123456GHI789JKLM"] })], [p])[0]!.kind).toBe("confirmar");
  });

  it("nunca confirma solo por importe: queda buscando, con sugerencia", () => {
    expect(run([order({ operationIds: ["999999999999"] })], [payment()])[0]).toMatchObject({ kind: "buscando", candidates: [{ id: "100000000001" }] });
  });

  it("no confirma un pago anterior a la reserva", () => {
    expect(run([order({ createdAt: "2026-12-14T19:00:00.000Z" })], [payment()])[0]!.kind).toBe("buscando");
  });

  it("va a excepción si el importe no coincide o el pago ya se usó", () => {
    expect(run([order({ totalCents: 2_600_000 })], [payment()])[0]).toMatchObject({ kind: "excepcion", reason: "importe_distinto" });
    expect(run([order()], [payment()], ["100000000001"])[0]).toMatchObject({ kind: "excepcion", reason: "operacion_usada" });
  });

  it("un mismo pago reclamado por dos pedidos no se decide solo", () => {
    expect(run([order(), order({ orderId: "o2" })], [payment()]).map((v) => v.kind)).toEqual(["excepcion", "excepcion"]);
  });
});

// Formas observadas con datos reales (2026-12-15): ingreso por CVU con la hora en -04:00 y comprobantes de bancos distintos.
describe("transferencias bancarias con la forma real de la API", () => {
  const e2e = "86VRPQ2GXG5P4G0Y9GLY0M";
  const real = payment({
    id: 188365769589, operation_type: "account_fund", payment_method_id: "cvu", transaction_amount: 12000, date_approved: "2026-11-13T12:26:28.000-04:00",
    transaction_details: { bank_transfer_id: 130204453638, transaction_id: e2e }, point_of_interaction: { transaction_data: { e2e_id: e2e } },
  });
  const pending = (operationIds: string[]) => order({ totalCents: 1_200_000, createdAt: "2026-11-13T16:20:00.000Z", operationIds }); // 13:20 en Argentina

  it("confirma un comprobante cuyo «número de transacción» salió con O en lugar de 0 de la lectura óptica", () => {
    expect(run([pending(["86VRPQ2GXG5P4GOY9GLYOM"])], [real])[0]).toMatchObject({ kind: "confirmar", payment: { id: "188365769589", amountCents: 1_200_000 } });
  });

  it("el -04:00 de la API es la misma hora que en Argentina (-03:00): un pago de 13:26 no es anterior a una reserva de 13:20", () => {
    expect(run([pending([e2e])], [real])[0]!.kind).toBe("confirmar");
    expect(run([{ ...pending([e2e]), createdAt: "2026-11-13T16:40:00.000Z" }], [real])[0]!.kind).toBe("buscando"); // reserva a las 13:40: el pago ya estaba
  });

  it("un banco que muestra solo un número interno (8 dígitos) no se puede cruzar: queda buscando, con el pago como sugerencia", () => {
    expect(run([pending(["80010706"])], [real])[0]).toMatchObject({ kind: "buscando", candidates: [{ id: "188365769589" }] });
  });
});

describe("confirmación por importe (número interno del banco)", () => {
  // Reserva de 14:30 a 15:00 (Argentina); el pago de ejemplo llega a las 15:05, dentro de la demora admitida.
  const santander = (over: Partial<PendingCheck> = {}) => order({
    createdAt: "2026-12-14T17:30:00.000Z", expiresAt: "2026-12-14T18:00:00.000Z", operationIds: ["80010706"], receiptAmountCents: 1_300_000, receiptDate: "2026-12-14", ...over,
  });
  const rival = { orderId: "o2", totalCents: 1_300_000, createdAt: "2026-12-14T17:40:00.000Z", expiresAt: "2026-12-14T18:10:00.000Z" };
  const kind = (o: PendingCheck, payments: MpPayment[] = [payment()], rivals = [] as (typeof rival)[], used: string[] = []) => matchAll([o], payments, new Set(used), rivals)[0]!.kind;

  it("confirma con un único pago posible y ningún otro pedido que pueda ser su dueño", () => {
    expect(matchAll([santander()], [payment()], new Set())[0]).toMatchObject({ kind: "confirmar", by: "importe", payment: { id: "100000000001" } });
    expect(kind(santander({ receiptDate: "2026-12-14T15:06" }))).toBe("confirmar");
  });

  it("no confirma si otro pedido abierto del mismo importe pudo haber hecho ese pago", () => {
    expect(kind(santander(), [payment()], [rival])).toBe("buscando");
    expect(kind(santander(), [payment()], [{ ...rival, totalCents: 2_600_000 }])).toBe("confirmar");
    expect(kind(santander(), [payment()], [{ ...rival, createdAt: "2026-12-14T19:00:00.000Z", expiresAt: "2026-12-14T19:30:00.000Z" }])).toBe("confirmar"); // reservó después del pago
    expect(kind(santander(), [payment()], [{ ...rival, orderId: "o1" }])).toBe("confirmar"); // es el mismo pedido
  });

  it("no confirma con dos pagos posibles, ni con uno ya usado o identificado por el número de otro pedido", () => {
    expect(kind(santander(), [payment(), payment({ id: 100000000002 })])).toBe("buscando");
    expect(kind(santander(), [payment()], [], ["100000000001"])).toBe("buscando");
    const verdicts = matchAll([santander(), order({ orderId: "o2", operationIds: ["100000000001"] })], [payment()], new Set());
    expect(verdicts.map((v) => v.kind)).toEqual(["buscando", "confirmar"]);
  });

  it("exige comprobante leído que cierre: importe, día y hora", () => {
    expect(kind(santander({ receiptDate: null }))).toBe("buscando");
    expect(kind(santander({ receiptAmountCents: null }))).toBe("buscando");
    expect(kind(santander({ receiptAmountCents: 1_200_000 }))).toBe("buscando");
    expect(kind(santander({ receiptDate: "2026-12-13" }))).toBe("buscando");
    expect(kind(santander({ receiptDate: "2026-12-14T11:00" }))).toBe("buscando");
  });

  it("no confirma un pago que llegó mucho después de vencida la reserva", () => {
    expect(kind(santander(), [payment({ date_approved: "2026-12-14T18:00:00.000-03:00" })])).toBe("buscando");
  });

  it("si el comprobante muestra un código entre bancos que no está en la cuenta, no confirma por importe", () => {
    expect(kind(santander({ operationIds: ["86VRPQ2GXG5P4G0Y9GLY0M"] }))).toBe("buscando");
  });
});
