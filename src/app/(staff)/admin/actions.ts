"use server";

import { after } from "next/server";
import { z } from "zod";
import { deliverPending } from "@/lib/mail";
import { messageFor } from "@/lib/orders";
import { getStaffUser } from "@/lib/supabase/server";

const input = z.object({
  orderId: z.uuid(),
  decision: z.enum(["confirmar", "observar", "rechazar"]),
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
  const { orderId, decision } = parsed.data;

  const { supabase, user } = await getStaffUser();
  if (!user) return { ok: false, error: messageFor("sin_permiso") };

  const { data, error } = await supabase.rpc("reconcile_order", { p_order_id: orderId, p_decision: decision });
  if (error || !data) return { ok: false, error: messageFor(error?.message) };
  after(() => deliverPending()); // el aviso ya está encolado en la misma transacción; acá solo se intenta enviar
  return { ok: true, status: data };
}
