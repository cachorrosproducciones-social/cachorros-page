"use server";

import type { Candidate } from "@/lib/mercadopago/match";
import { runVerification } from "@/lib/mercadopago/verify";
import { after } from "next/server";
import { z } from "zod";
import { deliverPending } from "@/lib/mail";
import { messageFor } from "@/lib/orders";
import { getStaffUser } from "@/lib/supabase/server";

const input = z.object({
  orderId: z.uuid(),
  decision: z.enum(["confirmar", "observar", "rechazar"]),
  /** Pago sugerido por la búsqueda en Mercado Pago: solo su identificador; importe y fecha salen de la base. */
  paymentId: z.string().regex(/^[0-9A-Za-z._-]{4,40}$/).optional(),
});

export type ReconcileResult = { ok: true; status: string } | { ok: false; error: string };

/**
 * Decisión sobre un pedido con comprobante: confirmar, observar o rechazar. No se piden datos del movimiento ni un motivo
 * (decisión del propietario, 2026-12-07). La autorización (rol de pagos/administración con alcance al evento), el cupo, la
 * emisión de entradas, el aviso y la auditoría los resuelve la función de Postgres en UNA transacción.
 */
export async function reconcileAction(raw: unknown): Promise<ReconcileResult> {
  const parsed = input.safeParse(raw);
  if (!parsed.success) return { ok: false, error: messageFor("decision_invalida") };
  const { orderId, decision, paymentId } = parsed.data;

  const { supabase, user } = await getStaffUser();
  if (!user) return { ok: false, error: messageFor("sin_permiso") };

  let movement: { p_external_id: string; p_amount_cents: number; p_settled_at: string } | undefined;
  if (paymentId && decision === "confirmar") {
    const { data: check } = await supabase.from("payment_checks").select("candidates").eq("order_id", orderId).maybeSingle(); // RLS: pagos o administración
    const found = ((check?.candidates ?? []) as unknown as Candidate[]).find((c) => c.id === paymentId);
    if (!found) return { ok: false, error: messageFor("datos_invalidos") };
    movement = { p_external_id: found.id, p_amount_cents: found.amountCents, p_settled_at: found.settledAt };
  }
  const { data, error } = await supabase.rpc("reconcile_order", { p_order_id: orderId, p_decision: decision, ...movement });
  if (error || !data) return { ok: false, error: messageFor(error?.message) };
  after(() => deliverPending()); // el aviso ya está encolado en la misma transacción; acá solo se intenta enviar
  return { ok: true, status: data };
}

/** «Verificar ahora»: busca en Mercado Pago los pagos de los pedidos pendientes. */
export async function verifyNowAction(): Promise<{ ok: true; message: string } | { ok: false; error: string }> {
  const { supabase, user } = await getStaffUser();
  if (!user) return { ok: false, error: messageFor("sin_permiso") };
  const { data: roles } = await supabase.from("staff_roles").select("role").eq("user_id", user.id).in("role", ["admin", "payments"]).limit(1);
  if (!roles?.length) return { ok: false, error: messageFor("sin_permiso") };
  const result = await runVerification();
  if (result.error) return { ok: false, error: result.error };
  after(() => deliverPending());
  return { ok: true, message: result.ran ? `Búsqueda hecha: ${result.confirmed} confirmados, ${result.suggested} con pago encontrado, ${result.exceptions} en excepción.` : "No hay búsquedas pendientes, o se consultó hace instantes." };
}
