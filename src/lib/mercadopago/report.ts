/**
 * Conciliación ASISTIDA con el reporte «Todas las transacciones» de Mercado Pago (REQ-10, evaluación tardía).
 *
 * Estado: la automatización NO está activa. Esto es un motor de coincidencias probado con reportes SINTÉTICOS. Los nombres de
 * columna son un mapeo configurable: hay que verificarlos contra un reporte real y autorizado de Cachorros antes de confiar
 * en él (T08, prueba externa controlada). Lo que SÍ queda fijado por diseño:
 *  - una coincidencia solo por monto, fecha, imagen o nombre NUNCA es inequívoca: queda para revisión manual;
 *  - «inequívoca» = el número de operación que declaró el comprador es el identificador del movimiento Y el importe y la
 *    moneda coinciden exactos Y el movimiento es posterior a la reserva Y ese identificador no aparece repetido ni
 *    reclamado por otro pedido;
 *  - aplicar una coincidencia usa la MISMA transacción auditada que la conciliación manual (reconcile_order).
 */

export interface Movement {
  id: string;
  externalReference: string;
  amountCents: number;
  currency: string;
  settledAt: string; // ISO
  type: string;
}

export interface ColumnMap { id: string; externalReference: string; amount: string; currency: string; date: string; type: string }

/** Mapeo por defecto (a verificar contra el reporte real). */
export const DEFAULT_COLUMNS: ColumnMap = {
  id: "SOURCE_ID",
  externalReference: "EXTERNAL_REFERENCE",
  amount: "TRANSACTION_AMOUNT",
  currency: "TRANSACTION_CURRENCY",
  date: "TRANSACTION_DATE",
  type: "TRANSACTION_TYPE",
};

/** Tipos que representan dinero que ENTRA por transferencia/cobro. Cualquier otro nunca acredita un pedido. */
const INCOMING = new Set(["SETTLEMENT", "PAYMENT", "TRANSFER", "MONEY_IN", "TRANSFERENCIA", "COBRO"]);

export function parseCsv(text: string): string[][] {
  const delimiter = (text.split(/\r?\n/, 1)[0] ?? "").split(";").length > (text.split(/\r?\n/, 1)[0] ?? "").split(",").length ? ";" : ",";
  const rows: string[][] = [];
  let row: string[] = [], cell = "", quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i]!;
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === delimiter) { row.push(cell); cell = ""; }
    else if (c === "\n" || c === "\r") { if (c === "\r" && text[i + 1] === "\n") i++; row.push(cell); if (row.some((x) => x.trim() !== "")) rows.push(row); row = []; cell = ""; }
    else cell += c;
  }
  row.push(cell);
  if (row.some((x) => x.trim() !== "")) rows.push(row);
  return rows;
}

/** "24000", "24000.00", "24.000,50", "$ 24,000.50" → centavos enteros. null si es ambiguo ("1.234" puede ser mil o uno con tres decimales). */
export function parseAmountToCents(raw: string): number | null {
  const s = raw.replace(/[\s$ARS]/gi, "");
  if (!/^-?[\d.,]+$/.test(s)) return null;
  const lastDot = s.lastIndexOf("."), lastComma = s.lastIndexOf(",");
  let intPart: string, dec = "";
  if (lastDot >= 0 && lastComma >= 0) {
    const decSep = lastDot > lastComma ? "." : ",";
    const i = s.lastIndexOf(decSep);
    intPart = s.slice(0, i).replace(/[.,]/g, ""); dec = s.slice(i + 1);
  } else if (lastDot >= 0 || lastComma >= 0) {
    const sep = lastDot >= 0 ? "." : ",";
    const parts = s.split(sep);
    const tail = parts[parts.length - 1]!;
    if (parts.length > 2) { // varios separadores iguales: son de miles
      if (!parts.slice(1).every((p) => p.length === 3)) return null;
      intPart = parts.join("");
    } else if (tail.length === 3) return null; // "1.234": ambiguo
    else { intPart = parts[0]!; dec = tail; }
  } else intPart = s;
  if (dec.length > 2 || !/^-?\d+$/.test(intPart) || (dec && !/^\d+$/.test(dec))) return null;
  const cents = Number(intPart) * 100 + (intPart.startsWith("-") ? -1 : 1) * Number(dec.padEnd(2, "0"));
  return Number.isSafeInteger(cents) ? cents : null;
}

export interface ParseResult { movements: Movement[]; skipped: { line: number; reason: string }[] }

export function parseReport(csv: string, map: ColumnMap = DEFAULT_COLUMNS): ParseResult {
  const rows = parseCsv(csv.replace(/^﻿/, ""));
  const header = (rows[0] ?? []).map((h) => h.trim().toUpperCase());
  const col = (name: string) => header.indexOf(name.toUpperCase());
  const idx = { id: col(map.id), ref: col(map.externalReference), amount: col(map.amount), currency: col(map.currency), date: col(map.date), type: col(map.type) };
  const missing = Object.entries({ id: map.id, amount: map.amount, currency: map.currency, date: map.date }).filter(([k]) => idx[k as "id"] < 0).map(([, v]) => v);
  if (missing.length) throw new Error(`Faltan columnas en el reporte: ${missing.join(", ")}`);

  const movements: Movement[] = [], skipped: ParseResult["skipped"] = [];
  rows.slice(1).forEach((r, i) => {
    const line = i + 2;
    const id = (r[idx.id] ?? "").trim();
    const amount = parseAmountToCents(r[idx.amount] ?? "");
    const date = new Date((r[idx.date] ?? "").trim());
    if (!id) { skipped.push({ line, reason: "sin identificador" }); return; }
    if (amount === null) { skipped.push({ line, reason: "importe ambiguo o inválido" }); return; }
    if (Number.isNaN(date.getTime())) { skipped.push({ line, reason: "fecha inválida" }); return; }
    movements.push({ id, externalReference: idx.ref >= 0 ? (r[idx.ref] ?? "").trim() : "", amountCents: amount, currency: (r[idx.currency] ?? "").trim().toUpperCase(), settledAt: date.toISOString(), type: idx.type >= 0 ? (r[idx.type] ?? "").trim().toUpperCase() : "" });
  });
  return { movements, skipped };
}

export interface PendingOrder { orderId: string; code: string; totalCents: number; createdAt: string; operationId: string | null }

export type Verdict = "coincide" | "importe_distinto" | "moneda_distinta" | "anterior_a_la_reserva" | "tipo_no_ingreso" | "no_encontrado" | "sin_operacion" | "ambigua";

export interface Match { orderId: string; code: string; verdict: Verdict; movement: Movement | null; detail: string }

const DETAIL: Record<Verdict, string> = {
  coincide: "Número de operación, importe y moneda coinciden exactos. Se puede confirmar.",
  importe_distinto: "El número de operación existe pero el importe no coincide exacto: revisión manual.",
  moneda_distinta: "El número de operación existe pero la moneda no es ARS: revisión manual.",
  anterior_a_la_reserva: "El movimiento es anterior a la reserva: no puede ser de este pedido. Revisión manual.",
  tipo_no_ingreso: "El movimiento no es un ingreso de dinero: revisión manual.",
  no_encontrado: "No hay un movimiento con ese número de operación todavía (el reporte puede estar demorado). Revisión manual.",
  sin_operacion: "El comprador no declaró número de operación: una coincidencia solo por monto o fecha no alcanza. Revisión manual.",
  ambigua: "El identificador se repite en el reporte con datos distintos o lo reclama más de un pedido. Revisión manual.",
};

/** Una pequeña tolerancia por relojes distintos entre la reserva (nuestra base) y el asiento (la cuenta receptora). */
const CLOCK_SKEW_MS = 5 * 60_000;

export function matchOrders(orders: PendingOrder[], movements: Movement[]): Match[] {
  const byId = new Map<string, Movement[]>();
  for (const m of movements) byId.set(m.id, [...(byId.get(m.id) ?? []), m]);
  const claims = new Map<string, number>();
  for (const o of orders) if (o.operationId) claims.set(o.operationId, (claims.get(o.operationId) ?? 0) + 1);

  return orders.map((o): Match => {
    const make = (verdict: Verdict, movement: Movement | null = null): Match => ({ orderId: o.orderId, code: o.code, verdict, movement, detail: DETAIL[verdict] });
    if (!o.operationId) return make("sin_operacion");
    if ((claims.get(o.operationId) ?? 0) > 1) return make("ambigua");
    const found = byId.get(o.operationId) ?? [];
    if (found.length === 0) return make("no_encontrado");
    // Filas repetidas e idénticas (el reporte puede duplicar) cuentan como una; si difieren, es ambiguo.
    const distinct = new Map(found.map((m) => [`${m.amountCents}|${m.currency}|${m.settledAt}|${m.type}`, m]));
    if (distinct.size > 1) return make("ambigua");
    const m = [...distinct.values()][0]!;
    if (m.type && !INCOMING.has(m.type)) return make("tipo_no_ingreso", m);
    if (m.currency !== "ARS") return make("moneda_distinta", m);
    if (m.amountCents !== o.totalCents) return make("importe_distinto", m);
    if (new Date(m.settledAt).getTime() < new Date(o.createdAt).getTime() - CLOCK_SKEW_MS) return make("anterior_a_la_reserva", m);
    return make("coincide", m);
  });
}
