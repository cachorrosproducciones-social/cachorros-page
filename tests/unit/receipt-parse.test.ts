import { describe, expect, it } from "vitest";
import { isIncomplete, mergeReceipts, parseReceipt } from "@/lib/receipt/parse";

// Textos INVENTADOS que imitan la disposición (y los errores de lectura) de cada comprobante. Nunca datos reales.
const text = (...lines: string[]) => lines.join("\n");

describe("parseReceipt", () => {
  it("Mercado Pago: importe grande y número en la línea siguiente", () => {
    expect(parseReceipt(text("mercado", "pago", "Comprobante de transferencia", "Lunes, 03 de marzo de 2025 a las 18:58 hs", "$ 13.000", "CVU: 0000003100000000000001", "Número de operación de Mercado Pago", "100000000001")))
      .toMatchObject({ operationIds: ["100000000001"], amountCents: 1_300_000, date: "2025-03-03T18:58", issuer: "Mercado Pago", notExecuted: false });
  });

  it("Mercado Pago a otro banco: número de operación y código de identificación", () => {
    const r = parseReceipt(text("mercado pago", "2/noviembre/2026 a las 21:09.", "$ 250.000", "CBU: 1430000000000000000001", "N.* de operación de Mercado Pago", "100000000002", "Código de identificación", "411000000000AB1C2D"));
    expect(r.operationIds).toEqual(["100000000002", "411000000000AB1C2D"]);
    expect(r).toMatchObject({ amountCents: 25_000_000, date: "2026-11-02T21:09", destination: "1430000000000000000001" });
  });

  it("COELSA ID, rótulo mal leído y fecha en inglés con p. m.", () => {
    const r = parseReceipt(text("Mercado Pago", "Apr 16, 2024 1:44 PM", "$250.000,00", "COELSA ID", "ABCDEF123456GHI789JKLM", "Codigo de tranferencia 58900000001"));
    expect(r.operationIds).toEqual(["ABCDEF123456GHI789JKLM", "58900000001"]);
    expect(r.date).toBe("2024-04-16T13:44");
  });

  it("homebanking: «Importe debitado» y «N* comprobante»", () => {
    expect(parseReceipt(text("Comprobante de transferencia", "Importe debitado $ 75.000,00", "Fecha de ejecución 11/12/2023", "N* comprobante 76000001")))
      .toMatchObject({ operationIds: ["76000001"], amountCents: 7_500_000, date: "2023-12-11" });
  });

  it("fecha a la que la lectura le comió una barra", () => {
    expect(parseReceipt(text("Importe Debitad o $ 60.000,00", "Fecha 21/092016", "Número de Comprobante 19000001", "Santander Río"))).toMatchObject({ date: "2016-09-21", issuer: "Santander" });
  });

  it("«Número de transacción», monto sin rótulo de moneda y alias", () => {
    expect(parseReceipt(text("BNA+", "Monto", "$2.000.000,00", "Alias", "MI.ALIAS.MP", "Número de transacción", "0V1ABC1L7XWMXD7NZ00AA", "Fecha", "05/11/2025 11:41:16")))
      .toMatchObject({ operationIds: ["0V1ABC1L7XWMXD7NZ00AA"], amountCents: 200_000_000, destination: "MI.ALIAS.MP", issuer: "BNA+", date: "2025-11-05T11:41" });
  });

  it("DEBIN todavía no ejecutado: se marca, y el emisor es el banco del encabezado", () => {
    const r = parseReceipt(text("| BANCOR", "Código de transacción", "A1B2C3", "Banco SANTANDER", "Importe $ 542.400,00", "ld de DEBIN ZZZZZ1234ABCD5678EFGH9", "Estado INICIADO"));
    expect(r).toMatchObject({ notExecuted: true, issuer: "Bancor", amountCents: 54_240_000 });
    expect(r.operationIds).toEqual(["A1B2C3", "ZZZZZ1234ABCD5678EFGH9"]);
  });

  it("no inventa datos con un texto cualquiera", () => {
    expect(parseReceipt("una foto de la pista")).toEqual({ operationIds: [], amountCents: null, date: null, issuer: null, destination: null, notExecuted: false });
  });

  it("la segunda lectura solo completa lo que faltó", () => {
    const first = parseReceipt(text("Número de operación", "100000000003"));
    expect(isIncomplete(first)).toBe(true);
    const merged = mergeReceipts(first, parseReceipt(text("$ 9.000", "Fecha 01/02/2026", "Número de operación", "100000000003")));
    expect(merged).toMatchObject({ operationIds: ["100000000003"], amountCents: 900_000, date: "2026-02-01" });
    expect(isIncomplete(merged)).toBe(false);
  });
});
