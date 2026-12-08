import { timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Mantenimiento programado (cron, con `Authorization: Bearer <JOBS_SECRET>`):
 *  - elimina comprobantes de pedidos que NUNCA se confirmaron (rechazados, cancelados, vencidos sin envío tardío) con más de
 *    PROOF_RETENTION_DAYS días (por defecto 90: el plazo definitivo lo confirma el propietario);
 *  - limpia contadores de límite de frecuencia vencidos;
 *  - borra las subidas a la galería que quedaron a medias (objetos en «gallery/pending/» con más de un día: el panel pidió
 *    lugar para subir pero el archivo nunca se publicó).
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

  let pendingDeleted = 0;
  const { data: pending } = await admin.storage.from("gallery").list("pending", { limit: 1000, sortBy: { column: "created_at", order: "asc" } });
  const cutoff = Date.now() - 86_400_000;
  const stalePending = (pending ?? []).filter((o) => o.id && o.created_at && Date.parse(o.created_at) < cutoff).map((o) => `pending/${o.name}`);
  if (stalePending.length) { const rm = await admin.storage.from("gallery").remove(stalePending); if (!rm.error) pendingDeleted = stalePending.length; }

  return NextResponse.json({ proofsDeleted: deleted, rateLimitsPurged: purged ?? 0, galleryPendingDeleted: pendingDeleted, retentionDays: days }, { headers: { "Cache-Control": "no-store" } });
}
