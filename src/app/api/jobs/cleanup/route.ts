import { timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { purgeOldProofs } from "@/lib/retention";
import { createAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Mantenimiento programado (cron, con `Authorization: Bearer <JOBS_SECRET>`):
 *  - elimina los comprobantes de eventos que terminaron hace más de PROOF_RETENTION_DAYS días (por defecto 30);
 *  - limpia contadores de límite de frecuencia vencidos;
 *  - borra las subidas a la galería que quedaron a medias (objetos en «gallery/pending/» con más de un día: el panel pidió
 *    lugar para subir pero el archivo nunca se publicó).
 * Los de eventos próximos o en curso NO se tocan.
 */
export async function POST(request: NextRequest) {
  const secret = process.env.JOBS_SECRET;
  const given = (request.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (!secret || given.length !== secret.length || !timingSafeEqual(Buffer.from(given), Buffer.from(secret))) return new NextResponse("No autorizado", { status: 401 });

  const admin = createAdminClient();
  const proofs = await purgeOldProofs();
  if (proofs.error) return NextResponse.json({ error: proofs.error }, { status: 500 });

  const { data: purged } = await admin.rpc("purge_rate_limits", { p_older_than_seconds: 86400 });

  let pendingDeleted = 0;
  const { data: pending } = await admin.storage.from("gallery").list("pending", { limit: 1000, sortBy: { column: "created_at", order: "asc" } });
  const cutoff = Date.now() - 86_400_000;
  const stalePending = (pending ?? []).filter((o) => o.id && o.created_at && Date.parse(o.created_at) < cutoff).map((o) => `pending/${o.name}`);
  if (stalePending.length) { const rm = await admin.storage.from("gallery").remove(stalePending); if (!rm.error) pendingDeleted = stalePending.length; }

  return NextResponse.json({ proofsDeleted: proofs.deleted, rateLimitsPurged: purged ?? 0, galleryPendingDeleted: pendingDeleted, retentionDays: proofs.days }, { headers: { "Cache-Control": "no-store" } });
}
