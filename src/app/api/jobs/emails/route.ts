import { timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { deliverPending } from "@/lib/mail";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Procesa la bandeja de correo. Lo invoca un programador (cron) con `Authorization: Bearer <JOBS_SECRET>`.
 * Sin secreto configurado el endpoint está deshabilitado.
 */
export async function POST(request: NextRequest) {
  const secret = process.env.JOBS_SECRET;
  const given = (request.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  const ok = !!secret && given.length === secret.length && timingSafeEqual(Buffer.from(given), Buffer.from(secret));
  if (!ok) return new NextResponse("No autorizado", { status: 401 });
  return NextResponse.json(await deliverPending(50), { headers: { "Cache-Control": "no-store" } });
}
