/**
 * Cruce entre pedidos pendientes y pagos recibidos en Mercado Pago. Puro y sin red: toda la regla vive acá.
 *
 * Se confirma solo de dos maneras, siempre con un pago aprobado, recibido por la cuenta, en pesos, por el importe EXACTO,
 * posterior a la reserva y no usado:
 *  1. «numero»: un número del comprobante identifica ese pago.
 *  2. «importe» (decisión del propietario, 2026-12-15): el banco muestra un número interno que no está en la API. Vale
 *     únicamente si hay UN solo pago posible y NINGÚN otro pedido que pueda ser su dueño (ver `byAmount`).
 */
export interface MpPayment {
  id: number | string;
  status?: string;
  operation_type?: string;
  payment_method_id?: string;
  currency_id?: string;
  transaction_amount?: number;
  date_created?: string;
  date_approved?: string | null;
  collector_id?: number | string | null;
  collector?: { id?: number | string | null } | null;
  transaction_details?: { bank_transfer_id?: number | string | null; transaction_id?: string | null; acquirer_reference?: string | null } | null;
  point_of_interaction?: { transaction_data?: { e2e_id?: string | null; transaction_id?: string | null; bank_transfer_id?: number | string | null } | null } | null;
}

export interface PendingCheck {
  orderId: string;
  totalCents: number;
  createdAt: string;
  operationIds: string[];
  /** Fin de la reserva y datos leídos del comprobante: solo hacen falta para confirmar por importe. */
  expiresAt?: string | null;
  receiptAmountCents?: number | null;
  receiptDate?: string | null;
}

/** Cualquier pedido que todavía podría ser el dueño de un pago (incluidos los que se verifican en esta pasada). */
export interface Rival {
  orderId: string;
  totalCents: number;
  createdAt: string;
  expiresAt: string;
}

export interface Candidate {
  id: string;
  amountCents: number;
  settledAt: string;
  method: string | null;
}

export type Verdict =
  | { orderId: string; kind: "confirmar"; by: "numero" | "importe"; payment: Candidate }
  | { orderId: string; kind: "excepcion"; reason: "importe_distinto" | "varias_coincidencias" | "operacion_usada"; candidates: Candidate[] }
  | { orderId: string; kind: "buscando"; candidates: Candidate[] };

const INCOMING = new Set(["account_fund", "money_transfer"]);
const CLOCK_SLACK_MS = 5 * 60_000;
/** Después del fin de la reserva, cuánto puede haber tardado la transferencia en salir. */
const PAY_GRACE_MS = 30 * 60_000;
/** Diferencia admitida entre la hora impresa en el comprobante y la del pago. */
const RECEIPT_TIME_SLACK_MS = 10 * 60_000;
const MAX_CANDIDATES = 5;
/** Un código entre bancos (COELSA / e2e) tiene 19 o 22 caracteres: si figura, tiene que coincidir. */
const INTERBANK_ID_LENGTH = 18;

/** Compara códigos sin importar espacios, guiones, mayúsculas, ceros a la izquierda ni las confusiones O/0 e I/1 de la lectura. */
export function canonicalId(raw: string | number): string {
  const s = String(raw).toUpperCase().replace(/[^0-9A-Z]/g, "").replace(/O/g, "0").replace(/I/g, "1");
  return /^\d+$/.test(s) ? s.replace(/^0+/, "") : s;
}

/** Distancia de edición acotada: corta apenas supera el máximo. */
function within(a: string, b: string, max: number): boolean {
  if (Math.abs(a.length - b.length) > max) return false;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) row[j] = Math.min(row[j - 1]! + 1, prev[j]! + 1, prev[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1));
    if (Math.min(...row) > max) return false;
    prev = row;
  }
  return prev[b.length]! <= max;
}

/** Menos de 6 caracteres no identifica nada. En los códigos largos (COELSA, con letras) se toleran 2 caracteres mal leídos. */
export function sameOperation(declared: string, real: string | number): boolean {
  const a = canonicalId(declared), b = canonicalId(real);
  if (a.length < 6 || b.length < 6) return false;
  if (a === b) return true;
  return a.length >= 18 && /[A-Z]/.test(a) && within(a, b, 2);
}

function identifiers(p: MpPayment): (string | number)[] {
  const d = p.transaction_details, t = p.point_of_interaction?.transaction_data;
  return [p.id, d?.bank_transfer_id, d?.transaction_id, d?.acquirer_reference, t?.e2e_id, t?.transaction_id, t?.bank_transfer_id].filter((v): v is string | number => v !== null && v !== undefined && v !== "");
}

/** Pagos que entraron a ESTA cuenta, aprobados y en pesos. */
export function incoming(payments: MpPayment[], accountId: string): MpPayment[] {
  return payments.filter((p) =>
    p.status === "approved" && p.currency_id === "ARS" && INCOMING.has(p.operation_type ?? "")
    && String(p.collector_id ?? p.collector?.id ?? "") === accountId && Boolean(p.date_approved));
}

const toCandidate = (p: MpPayment): Candidate => ({ id: String(p.id), amountCents: Math.round((p.transaction_amount ?? 0) * 100), settledAt: p.date_approved!, method: p.payment_method_id ?? null });

/** Argentina no cambia la hora: siempre UTC-3. */
const argentinaDay = (ms: number) => new Date(ms - 3 * 3_600_000).toISOString().slice(0, 10);

function receiptFits(receiptDate: string, paidAt: number): boolean {
  if (receiptDate.length === 10) return receiptDate === argentinaDay(paidAt);
  return Math.abs(Date.parse(`${receiptDate}:00-03:00`) - paidAt) <= RECEIPT_TIME_SLACK_MS;
}

/** Pudo haber pagado: el pago cae entre el inicio de su reserva y el fin más la demora admitida. */
function couldHavePaid(createdAt: string, expiresAt: string, paidAt: number): boolean {
  return paidAt >= Date.parse(createdAt) - CLOCK_SLACK_MS && paidAt <= Date.parse(expiresAt) + PAY_GRACE_MS;
}

/** El único pago que puede ser de este pedido cuando ningún número coincide; null ante cualquier duda. */
function byAmount(o: PendingCheck, free: MpPayment[], rivals: readonly Rival[]): MpPayment | null {
  if (!o.expiresAt || !o.receiptDate || o.receiptAmountCents !== o.totalCents) return null;
  if (o.operationIds.some((id) => canonicalId(id).length >= INTERBANK_ID_LENGTH)) return null;
  if (free.length !== 1) return null;
  const payment = free[0]!, paidAt = Date.parse(payment.date_approved!);
  if (!couldHavePaid(o.createdAt, o.expiresAt, paidAt) || !receiptFits(o.receiptDate, paidAt)) return null;
  const contested = rivals.some((r) => r.orderId !== o.orderId && r.totalCents === o.totalCents && couldHavePaid(r.createdAt, r.expiresAt, paidAt));
  return contested ? null : payment;
}

export function matchAll(pending: PendingCheck[], payments: MpPayment[], used: ReadonlySet<string>, rivals: readonly Rival[] = []): Verdict[] {
  const perOrder = pending.map((o) => {
    const since = new Date(o.createdAt).getTime() - CLOCK_SLACK_MS;
    const recent = payments.filter((p) => new Date(p.date_approved!).getTime() >= since);
    const named = recent.filter((p) => o.operationIds.some((id) => identifiers(p).some((real) => sameOperation(id, real))));
    return { o, recent, named };
  });
  // Un mismo pago reclamado por dos pedidos: no se decide solo.
  const claims = new Map<string, number>();
  for (const { named } of perOrder) for (const p of named) claims.set(String(p.id), (claims.get(String(p.id)) ?? 0) + 1);

  return perOrder.map(({ o, recent, named }): Verdict => {
    const free = named.filter((p) => !used.has(String(p.id)));
    const exact = free.filter((p) => toCandidate(p).amountCents === o.totalCents);
    if (exact.length === 1 && (claims.get(String(exact[0]!.id)) ?? 0) === 1) return { orderId: o.orderId, kind: "confirmar", by: "numero", payment: toCandidate(exact[0]!) };
    const list = (ps: MpPayment[]) => ps.slice(0, MAX_CANDIDATES).map(toCandidate);
    if (exact.length) return { orderId: o.orderId, kind: "excepcion", reason: "varias_coincidencias", candidates: list(exact) };
    if (free.length) return { orderId: o.orderId, kind: "excepcion", reason: "importe_distinto", candidates: list(free) };
    if (named.length) return { orderId: o.orderId, kind: "excepcion", reason: "operacion_usada", candidates: [] };
    // Sin número que coincida: los pagos libres del mismo importe (ni usados ni señalados por el número de otro pedido).
    const same = recent.filter((p) => !used.has(String(p.id)) && !claims.has(String(p.id)) && toCandidate(p).amountCents === o.totalCents);
    const only = byAmount(o, same, rivals);
    if (only) return { orderId: o.orderId, kind: "confirmar", by: "importe", payment: toCandidate(only) };
    return { orderId: o.orderId, kind: "buscando", candidates: list(same) };
  });
}
