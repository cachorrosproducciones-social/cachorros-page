import { describe, expect, it } from "vitest";
import { matchOrders, parseAmountToCents, parseReport, type PendingOrder } from "@/lib/mercadopago/report";

// T08 · reportes SINTÉTICOS: fecha, monto, referencia vacía, duplicado, fichero demorado y coincidencias ambiguas.

const HEAD = "TRANSACTION_DATE,SOURCE_ID,EXTERNAL_REFERENCE,TRANSACTION_TYPE,TRANSACTION_AMOUNT,TRANSACTION_CURRENCY";
const order = (over: Partial<PendingOrder> = {}): PendingOrder => ({ orderId: "o1", code: "AAAA1111", totalCents: 2_400_000, createdAt: "2026-12-12T20:00:00.000Z", operationId: "1234567890", ...over });
const report = (...lines: string[]) => parseReport([HEAD, ...lines].join("\n")).movements;

describe("parseAmountToCents", () => {
  it("interpreta formatos con punto o coma decimal", () => {
    expect(parseAmountToCents("24000")).toBe(2_400_000);
    expect(parseAmountToCents("24000.00")).toBe(2_400_000);
    expect(parseAmountToCents("24.000,50")).toBe(2_400_050);
    expect(parseAmountToCents("24,000.50")).toBe(2_400_050);
    expect(parseAmountToCents("1.234.567")).toBe(123_456_700);
    expect(parseAmountToCents("$ 12,5")).toBe(1_250);
  });
  it("rechaza lo ambiguo en vez de adivinar", () => {
    for (const bad of ["1.234", "1,234", "abc", "", "12.345,678", "1.23.4"]) expect(parseAmountToCents(bad), bad).toBeNull();
  });
});

describe("parseReport", () => {
  it("lee comas o punto y coma, comillas y BOM; reporta filas inválidas sin abortar", () => {
    const csv = `﻿TRANSACTION_DATE;SOURCE_ID;EXTERNAL_REFERENCE;TRANSACTION_TYPE;TRANSACTION_AMOUNT;TRANSACTION_CURRENCY\n2026-12-12T21:09:00Z;1234567890;"ref; con punto y coma";SETTLEMENT;"24.000,00";ARS\n2026-12-12T21:10:00Z;;;SETTLEMENT;100;ARS\nfecha-mala;999;;SETTLEMENT;100;ARS\n2026-12-12T21:11:00Z;555;;SETTLEMENT;1.234;ARS`;
    const r = parseReport(csv);
    expect(r.movements).toHaveLength(1);
    expect(r.movements[0]).toMatchObject({ id: "1234567890", amountCents: 2_400_000, currency: "ARS", externalReference: "ref; con punto y coma" });
    expect(r.skipped.map((s) => s.reason)).toEqual(["sin identificador", "fecha inválida", "importe ambiguo o inválido"]);
  });
  it("falla claro si faltan columnas obligatorias", () => {
    expect(() => parseReport("A,B\n1,2")).toThrow(/Faltan columnas/);
  });
});

describe("matchOrders: solo es inequívoco con número de operación + importe y moneda exactos", () => {
  it("coincide: operación, importe, moneda y fecha posterior a la reserva", () => {
    const m = matchOrders([order()], report("2026-12-12T21:09:00Z,1234567890,,SETTLEMENT,24000.00,ARS"));
    expect(m[0]).toMatchObject({ verdict: "coincide", movement: { id: "1234567890" } });
  });

  it("solo monto o fecha NUNCA alcanzan: sin número de operación declarado queda manual", () => {
    const m = matchOrders([order({ operationId: null })], report("2026-12-12T21:09:00Z,1234567890,,SETTLEMENT,24000.00,ARS"));
    expect(m[0]!.verdict).toBe("sin_operacion");
  });

  it("importe distinto, moneda distinta, tipo que no es ingreso y fecha anterior: manual", () => {
    const base = order();
    expect(matchOrders([base], report("2026-12-12T21:09:00Z,1234567890,,SETTLEMENT,23999.99,ARS"))[0]!.verdict).toBe("importe_distinto");
    expect(matchOrders([base], report("2026-12-12T21:09:00Z,1234567890,,SETTLEMENT,24000.00,USD"))[0]!.verdict).toBe("moneda_distinta");
    expect(matchOrders([base], report("2026-12-12T21:09:00Z,1234567890,,REFUND,24000.00,ARS"))[0]!.verdict).toBe("tipo_no_ingreso");
    expect(matchOrders([base], report("2026-12-10T21:09:00Z,1234567890,,SETTLEMENT,24000.00,ARS"))[0]!.verdict).toBe("anterior_a_la_reserva");
  });

  it("referencia vacía en el reporte no impide coincidir (el identificador es el número de operación, no la referencia externa)", () => {
    const m = matchOrders([order()], report("2026-12-12T21:09:00Z,1234567890,,SETTLEMENT,24000.00,ARS"));
    expect(m[0]!.movement!.externalReference).toBe("");
    expect(m[0]!.verdict).toBe("coincide");
  });

  it("fichero demorado: si el movimiento todavía no está, queda manual (no se rechaza ni se confirma)", () => {
    expect(matchOrders([order()], report("2026-12-12T21:09:00Z,777,,SETTLEMENT,24000.00,ARS"))[0]!.verdict).toBe("no_encontrado");
    expect(matchOrders([order()], [])[0]!.verdict).toBe("no_encontrado");
  });

  it("duplicados: filas idénticas cuentan una; si difieren, es ambiguo", () => {
    const line = "2026-12-12T21:09:00Z,1234567890,,SETTLEMENT,24000.00,ARS";
    expect(matchOrders([order()], report(line, line))[0]!.verdict).toBe("coincide");
    expect(matchOrders([order()], report(line, "2026-12-12T21:09:00Z,1234567890,,SETTLEMENT,12000.00,ARS"))[0]!.verdict).toBe("ambigua");
  });

  it("dos pedidos que declaran la misma operación: ninguno se confirma (un movimiento acredita un solo pedido)", () => {
    const m = matchOrders([order(), order({ orderId: "o2", code: "BBBB2222" })], report("2026-12-12T21:09:00Z,1234567890,,SETTLEMENT,24000.00,ARS"));
    expect(m.map((x) => x.verdict)).toEqual(["ambigua", "ambigua"]);
  });

  it("varios pedidos y un reporte mixto: solo los inequívocos se marcan", () => {
    const orders = [order(), order({ orderId: "o2", code: "BBBB2222", operationId: "2222222222", totalCents: 1_200_000 }), order({ orderId: "o3", code: "CCCC3333", operationId: null })];
    const m = matchOrders(orders, report("2026-12-12T21:09:00Z,1234567890,,SETTLEMENT,24000.00,ARS", "2026-12-12T21:12:00Z,2222222222,,SETTLEMENT,11000.00,ARS"));
    expect(m.map((x) => x.verdict)).toEqual(["coincide", "importe_distinto", "sin_operacion"]);
  });
});
