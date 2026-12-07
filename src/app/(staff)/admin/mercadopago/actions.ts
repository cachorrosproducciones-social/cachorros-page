"use server";

import { after } from "next/server";
import { z } from "zod";
import { deliverPending } from "@/lib/mail";
import { matchOrders, parseReport, type Match, type PendingOrder } from "@/lib/mercadopago/report";
import { messageFor } from "@/lib/orders";
import { allow } from "@/lib/rate-limit";
import { getStaffUser } from "@/lib/supabase/server";

const MAX_BYTES = 1_000_000;

export interface PreviewRow { orderId: string; code: string; verdict: Match["verdict"]; detail: string; movementId: string | null; amountCents: number | null }
export type PreviewResult = { ok: true; rows: PreviewRow[]; movements: number; skipped: { line: number; reason: string }[] } | { ok: false; error: string };
export type ApplyResult = { ok: true; applied: number; failures: { code: string; error: string }[] } | { ok: false; error: string };

const csvInput = z.object({ csv: z.string().min(10).max(MAX_BYTES) });

/** Carga la cola real de pedidos por conciliar con la sesión de quien opera (la base exige rol de pagos o administración). */
async function load(csv: string) {
  const { supabase, user } = await getStaffUser();
  if (!user) return { ok: false, error: messageFor("sin_permiso") } as const;
  if (!(await allow(`mp:${user.id}`, 10, 60_000))) return { ok: false, error: "Hiciste muchos intentos seguidos. Esperá un minuto." } as const;
  const { data, error } = await supabase.rpc("conciliation_queue");
  if (error) return { ok: false, error: messageFor(error.message) } as const;
  let report;
  try { report = parseReport(csv); } catch (e) { return { ok: false, error: e instanceof Error ? e.message : "No se pudo leer el reporte." } as const; }
  const queue = (data ?? []).filter((r) => r.status === "en_revision" || r.status === "observado");
  const pending: PendingOrder[] = queue.map((r) => ({ orderId: r.order_id, code: r.code, totalCents: r.total_cents, createdAt: r.created_at, operationId: r.operation_id }));
  return { ok: true, supabase, report, matches: matchOrders(pending, report.movements) } as const;
}

/** Vista previa: NO cambia nada. Muestra qué coincide de forma inequívoca y por qué el resto queda para revisión manual. */
export async function previewMatchesAction(raw: unknown): Promise<PreviewResult> {
  const parsed = csvInput.safeParse(raw);
  if (!parsed.success) return { ok: false, error: "Elegí un archivo CSV de hasta 1 MB." };
  const r = await load(parsed.data.csv);
  if (!r.ok) return r;
  return {
    ok: true,
    movements: r.report.movements.length,
    skipped: r.report.skipped,
    rows: r.matches.map((m) => ({ orderId: m.orderId, code: m.code, verdict: m.verdict, detail: m.detail, movementId: m.movement?.id ?? null, amountCents: m.movement?.amountCents ?? null })),
  };
}

/**
 * Confirma SOLO las coincidencias inequívocas, una por una, con la misma función transaccional y auditada de la conciliación
 * manual. El servidor vuelve a calcular todo desde el archivo: nunca confía en lo que mostró el cliente.
 */
export async function applyMatchesAction(raw: unknown): Promise<ApplyResult> {
  const parsed = csvInput.safeParse(raw);
  if (!parsed.success) return { ok: false, error: "Elegí un archivo CSV de hasta 1 MB." };
  const r = await load(parsed.data.csv);
  if (!r.ok) return r;

  let applied = 0;
  const failures: { code: string; error: string }[] = [];
  for (const m of r.matches.filter((x) => x.verdict === "coincide" && x.movement)) {
    const mv = m.movement!;
    const { error } = await r.supabase.rpc("reconcile_order", { p_order_id: m.orderId, p_decision: "confirmar", p_external_id: mv.id, p_amount_cents: mv.amountCents, p_settled_at: mv.settledAt });
    if (error) failures.push({ code: m.code, error: messageFor(error.message) });
    else applied++;
  }
  if (applied) after(() => deliverPending());
  return { ok: true, applied, failures };
}
