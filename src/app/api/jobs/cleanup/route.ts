import { timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Mantenimiento programado (cron, con `Authorization: Bearer <JOBS_SECRET>`):
 *  - elimina comprobantes de pedidos que NUNCA se confirmaron (rechazados, cancelados, vencidos sin envío tardío) con más de
 *    PROOF_RETENTION_DAYS días (por defecto 90: el plazo definitivo lo confirma el propietario);
 *  - limpia contadores de límite de frecuencia vencidos.
 * Los comprobantes de pedidos confirmados o devueltos NO se tocan.
 */
export async function POST(request: NextRequest) {
  const secret = process.env.JOBS_SECRET;
  const given = (request.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (!secret || given.length !== secret.length || !timingSafeEqual(Buffer.from(given), Buffer.from(secret))) return new NextResponse("No autorizado", { status: 401 });

  const days = Math.max(1, Number(process.env.PROOF_RETENTION_DAYS ?? 90) || 90);
  const admin = createAdminClient();
  const { data: stale, error } = await admin.rpc("claim_stale_proofs", { p_days: days, p_limit: 100 });
  if (error) return NextResponse.json({ error: "No se pudo leer la retención" }, { status: 500 });

  let deleted = 0;
  for (const p of stale ?? []) {
    const rm = await admin.storage.from("comprobantes").remove([p.storage_path]);
    if (rm.error) continue; // si el archivo no se pudo borrar, no se pierde el registro: se reintenta en la próxima corrida
    await admin.rpc("delete_stale_proof", { p_proof_id: p.proof_id });
    deleted++;
  }
  const { data: purged } = await admin.rpc("purge_rate_limits", { p_older_than_seconds: 86400 });
  return NextResponse.json({ proofsDeleted: deleted, rateLimitsPurged: purged ?? 0, retentionDays: days }, { headers: { "Cache-Control": "no-store" } });
}
