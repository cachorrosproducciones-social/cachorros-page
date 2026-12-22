import "server-only";
import type { Json } from "../database.types";
import { allow } from "../rate-limit";
import { createAdminClient } from "../supabase/admin";
import { accountId, searchPayments } from "./client";
import { mercadoPago } from "./config";
import { incoming, matchAll, type PendingCheck, type Rival } from "./match";
import { isDue } from "./schedule";

const WINDOW_MS = 72 * 3_600_000;
const PROOF_WAIT_MS = 24 * 3_600_000;
const RIVAL_LIMIT = 1000;

export interface VerifyResult { ran: boolean; confirmed: number; suggested: number; exceptions: number; error?: string }

const skipped: VerifyResult = { ran: false, confirmed: 0, suggested: 0, exceptions: 0 };

/** Un pedido se sigue buscando mientras espera su pago; el dinero puede llegar después del plazo (sin_coincidencia). */
function retryable(c: { state: string; reason: string | null; operation_ids: string[]; orders: { status: string; late: boolean } }): boolean {
  const retry = c.state === "buscando" || c.reason === "sin_coincidencia";
  return retry && c.operation_ids.length > 0 && (c.orders.status === "en_revision" || (c.orders.status === "vencido" && c.orders.late));
}

export interface PendingWork { verification: { pending: number; due: number }; emails: number }

/**
 * Lectura barata para el programador: cuántos pedidos esperan su pago, cuántos están «a término» de buscarse otra vez y
 * cuántos correos esperan salir. No llama a Mercado Pago ni cambia nada: si no hay nada, el programador no hace nada más.
 */
export async function pendingWork(): Promise<PendingWork> {
  const db = createAdminClient();
  const now = Date.now();
  let pending = 0, due = 0;
  if (mercadoPago()) {
    const { data } = await db
      .from("payment_checks")
      .select("state, reason, operation_ids, created_at, last_checked_at, orders!inner(status, late)")
      .in("state", ["buscando", "excepcion"])
      .gte("created_at", new Date(now - WINDOW_MS).toISOString());
    for (const c of (data ?? []).filter(retryable)) {
      pending++;
      if (isDue({ createdAt: c.created_at, lastCheckedAt: c.last_checked_at }, now)) due++;
    }
  }
  const nowIso = new Date(now).toISOString(), stale = new Date(now - 5 * 60_000).toISOString();
  const { count } = await db.from("email_outbox").select("id", { count: "exact", head: true })
    .or(`and(status.eq.pendiente,next_attempt_at.lte.${nowIso}),and(status.eq.enviando,next_attempt_at.lt.${stale})`);
  return { verification: { pending, due }, emails: count ?? 0 };
}

/**
 * Una pasada de verificación sobre TODOS los pedidos que esperan su pago. La disparan la pantalla del pedido, la tarea
 * programada y el panel; el límite de frecuencia evita repetir consultas a Mercado Pago.
 */
export async function runVerification(): Promise<VerifyResult> {
  const mp = mercadoPago();
  if (!mp) return skipped;
  const db = createAdminClient();
  await db.rpc("expire_stale_orders"); // pasa a excepción lo que agotó la espera

  const { data, error } = await db
    .from("payment_checks")
    .select("order_id, operation_ids, receipt_amount_cents, receipt_date, state, reason, proof_deadline_at, orders!inner(total_cents, created_at, expires_at, status, late)")
    .in("state", ["buscando", "excepcion"])
    .gte("created_at", new Date(Date.now() - WINDOW_MS).toISOString());
  if (error) return { ...skipped, error: "No se pudieron leer los pedidos pendientes" };

  const rows = (data ?? []).filter(retryable);
  if (!rows.length || !(await allow("mp:search", 6, 60_000))) return skipped;

  const pending: PendingCheck[] = rows.map((c) => ({
    orderId: c.order_id, operationIds: c.operation_ids, totalCents: c.orders.total_cents, createdAt: c.orders.created_at,
    expiresAt: c.orders.expires_at, receiptAmountCents: c.receipt_amount_cents, receiptDate: c.receipt_date,
  }));
  let payments;
  try {
    const since = new Date(Math.min(...pending.map((p) => new Date(p.createdAt).getTime())) - 5 * 60_000);
    const [me, found] = await Promise.all([accountId(mp.apiUrl, mp.token), searchPayments(mp.apiUrl, mp.token, since)]);
    payments = incoming(found, me);
  } catch (e) {
    return { ...skipped, error: e instanceof Error ? e.message : "Mercado Pago no respondió" };
  }

  const ids = payments.map((p) => String(p.id));
  const { data: taken, error: takenError } = ids.length ? await db.from("payment_movements").select("external_id").in("external_id", ids) : { data: [], error: null };
  if (takenError) return { ...skipped, error: "No se pudieron leer los movimientos usados" };

  // Sin la lista completa de pedidos que podrían ser dueños, no se confirma por importe: se le quita la fecha a todos.
  const rivals = await rivalOrders(db, pending);
  if (!rivals) for (const p of pending) p.receiptDate = null;

  const result: VerifyResult = { ran: true, confirmed: 0, suggested: 0, exceptions: 0 };
  const now = new Date().toISOString();
  for (const v of matchAll(pending, payments, new Set((taken ?? []).map((m) => m.external_id)), rivals ?? [])) {
    const row = rows.find((c) => c.order_id === v.orderId)!;
    // El archivo se pide con un plazo que no se reinicia en cada pasada.
    const exception = (reason: string, candidates: unknown) => db.from("payment_checks")
      .update({ state: "excepcion", reason, candidates: candidates as NonNullable<Json>, last_checked_at: now, proof_deadline_at: row.proof_deadline_at ?? new Date(Date.now() + PROOF_WAIT_MS).toISOString() })
      .eq("order_id", v.orderId).neq("state", "resuelto");

    if (v.kind === "confirmar" && mp.autoConfirm) {
      const { error: failed } = await db.rpc("auto_confirm_order", { p_order_id: v.orderId, p_external_id: v.payment.id, p_amount_cents: v.payment.amountCents, p_settled_at: v.payment.settledAt });
      if (!failed) {
        // Deja registrado cuáles se confirmaron sin coincidencia de número, para poder revisarlos.
        if (v.by === "importe") await db.from("payment_checks").update({ would_confirm: `importe:${v.payment.id}`, candidates: [v.payment] as unknown as NonNullable<Json> }).eq("order_id", v.orderId);
        result.confirmed++;
        continue;
      }
      const reason = failed.message.includes("sin_cupo") ? "sin_cupo" : failed.message.includes("movimiento_ya_usado") ? "operacion_usada" : null;
      if (reason) { await exception(reason, [v.payment]); result.exceptions++; }
    } else if (v.kind === "confirmar") {
      await db.from("payment_checks")
        .update({ state: "sugerido", reason: null, candidates: [v.payment] as unknown as NonNullable<Json>, would_confirm: v.payment.id, last_checked_at: now })
        .eq("order_id", v.orderId).neq("state", "resuelto");
      result.suggested++;
    } else if (v.kind === "excepcion") {
      await exception(v.reason, v.candidates);
      result.exceptions++;
    } else {
      await db.from("payment_checks").update({ candidates: v.candidates as unknown as NonNullable<Json>, last_checked_at: now }).eq("order_id", v.orderId).neq("state", "resuelto");
    }
  }
  return result;
}

/**
 * Pedidos que todavía podrían ser dueños de un pago del mismo importe: abiertos, o confirmados a mano sin movimiento
 * asociado (su pago sigue figurando como libre). null = no se pudo saber.
 */
async function rivalOrders(db: ReturnType<typeof createAdminClient>, pending: PendingCheck[]): Promise<Rival[] | null> {
  const since = new Date(Math.min(...pending.map((p) => new Date(p.createdAt).getTime())) - 3_600_000).toISOString();
  const { data, error } = await db
    .from("orders")
    .select("id, total_cents, created_at, expires_at, status")
    .in("total_cents", [...new Set(pending.map((p) => p.totalCents))])
    .in("status", ["reservado", "en_revision", "observado", "vencido", "confirmado"])
    .gte("expires_at", since)
    .limit(RIVAL_LIMIT);
  if (error || data.length >= RIVAL_LIMIT) return null;
  const confirmed = data.filter((o) => o.status === "confirmado").map((o) => o.id);
  const { data: paid, error: paidError } = confirmed.length ? await db.from("payment_movements").select("order_id").in("order_id", confirmed) : { data: [], error: null };
  if (paidError) return null;
  const settled = new Set((paid ?? []).map((m) => m.order_id));
  return data.filter((o) => !settled.has(o.id)).map((o) => ({ orderId: o.id, totalCents: o.total_cents, createdAt: o.created_at, expiresAt: o.expires_at }));
}
