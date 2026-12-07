"use server";

import { after } from "next/server";
import { z } from "zod";
import { deliverPending } from "@/lib/mail";
import { cordobaLocalToIso, parseArsToCents } from "@/lib/format";
import { messageFor } from "@/lib/orders";
import { getStaffUser } from "@/lib/supabase/server";

const input = z.object({
  orderId: z.uuid(),
  decision: z.enum(["confirmar", "observar", "rechazar"]),
  externalId: z.string().max(80).optional(),
  amount: z.string().max(30).optional(),
  settledAt: z.string().max(25).optional(),
  reason: z.string().max(500).optional(),
});

export type ReconcileResult = { ok: true; status: string } | { ok: false; error: string };

/**
 * Decisión de conciliación. La autorización (rol de pagos/administración con alcance al evento), el importe exacto,
 * el movimiento único, el cupo y la auditoría los resuelve la función de Postgres en UNA transacción.
 */
export async function reconcileAction(raw: unknown): Promise<ReconcileResult> {
  const parsed = input.safeParse(raw);
  if (!parsed.success) return { ok: false, error: messageFor("decision_invalida") };
  const { orderId, decision, externalId, amount, settledAt, reason } = parsed.data;

  const { supabase, user } = await getStaffUser();
  if (!user) return { ok: false, error: messageFor("sin_permiso") };

  let cents: number | null = null;
  let iso: string | null = null;
  if (decision === "confirmar") {
    cents = amount ? parseArsToCents(amount) : null;
    iso = settledAt ? cordobaLocalToIso(settledAt) : null;
    if (cents === null || iso === null) return { ok: false, error: messageFor("movimiento_incompleto") };
  }

  const { data, error } = await supabase.rpc("reconcile_order", {
    p_order_id: orderId,
    p_decision: decision,
    p_external_id: externalId?.trim() ?? undefined,
    p_amount_cents: cents ?? undefined,
    p_settled_at: iso ?? undefined,
    p_reason: reason?.trim() ?? undefined,
  });
  if (error || !data) return { ok: false, error: messageFor(error?.message) };
  after(() => deliverPending()); // el aviso ya está encolado en la misma transacción; acá solo se intenta enviar
  return { ok: true, status: data };
}
