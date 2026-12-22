import { timingSafeEqual } from "node:crypto";
import { after, NextResponse, type NextRequest } from "next/server";
import { deliverPending } from "@/lib/mail";
import { pendingWork, runVerification } from "@/lib/mercadopago/verify";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const noStore = { "Cache-Control": "no-store" };

function authorized(request: NextRequest): boolean {
  const secret = process.env.JOBS_SECRET;
  const given = (request.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  return !!secret && given.length === secret.length && timingSafeEqual(Buffer.from(given), Buffer.from(secret));
}

/**
 * Sonda barata para el programador (`Authorization: Bearer <JOBS_SECRET>`): dice si hay algo para hacer y no hace nada.
 * No llama a Mercado Pago. El programador solo pasa al `POST` cuando `verification.due > 0` (o hay correos pendientes).
 */
export async function GET(request: NextRequest) {
  if (!authorized(request)) return new NextResponse("No autorizado", { status: 401 });
  return NextResponse.json(await pendingWork(), { headers: noStore });
}

/**
 * Tarea programada (`Authorization: Bearer <JOBS_SECRET>`): busca en Mercado Pago los pagos de los pedidos que esperan
 * verificación, aunque la persona haya cerrado la página.
 */
export async function POST(request: NextRequest) {
  if (!authorized(request)) return new NextResponse("No autorizado", { status: 401 });
  const result = await runVerification();
  after(() => deliverPending());
  return NextResponse.json(result, { status: result.error ? 502 : 200, headers: noStore });
}
