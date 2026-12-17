import { timingSafeEqual } from "node:crypto";
import { after, NextResponse, type NextRequest } from "next/server";
import { deliverPending } from "@/lib/mail";
import { runVerification } from "@/lib/mercadopago/verify";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Tarea programada (cada pocos minutos, `Authorization: Bearer <JOBS_SECRET>`): busca en Mercado Pago los pagos de los
 * pedidos que esperan verificación, aunque la persona haya cerrado la página.
 */
export async function POST(request: NextRequest) {
  const secret = process.env.JOBS_SECRET;
  const given = (request.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (!secret || given.length !== secret.length || !timingSafeEqual(Buffer.from(given), Buffer.from(secret))) return new NextResponse("No autorizado", { status: 401 });
  const result = await runVerification();
  after(() => deliverPending());
  return NextResponse.json(result, { status: result.error ? 502 : 200, headers: { "Cache-Control": "no-store" } });
}
