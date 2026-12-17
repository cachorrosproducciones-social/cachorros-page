import { after, NextResponse, type NextRequest } from "next/server";
import * as z from "zod";
import { deliverPending } from "@/lib/mail";
import { mercadoPago } from "@/lib/mercadopago/config";
import { runVerification } from "@/lib/mercadopago/verify";
import { messageFor } from "@/lib/orders";
import { isSameOrigin } from "@/lib/origin";
import { allow } from "@/lib/rate-limit";
import { getUser } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const json = (body: Record<string, unknown>, status: number) => NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });

// Lo que el navegador leyó del comprobante. No es una prueba de pago: solo sirve para buscar el movimiento.
const input = z.object({
  operationIds: z.array(z.string().max(60)).max(10),
  amountCents: z.int().positive().max(2_000_000_000).nullable(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2})?$/).nullable(),
  source: z.enum(["lectura", "manual"]),
});

type Params = { params: Promise<{ code: string }> };
type Db = Awaited<ReturnType<typeof getUser>>["supabase"];

async function summary(supabase: Db, orderId: string) {
  const [{ data: order }, { data: check }] = await Promise.all([
    supabase.from("orders").select("status").eq("id", orderId).maybeSingle(),
    supabase.from("payment_checks").select("state, reason, would_confirm").eq("order_id", orderId).maybeSingle(),
  ]);
  const status = order?.status ?? null;
  // El archivo se guarda salvo que el pago se haya confirmado al momento por su número.
  const keepFile = status !== "confirmado" || Boolean(check?.would_confirm?.startsWith("importe:"));
  return { status, state: check?.state ?? null, reason: check?.reason ?? null, keepFile };
}

export async function POST(request: NextRequest, { params }: Params) {
  const { supabase, user } = await getUser();
  if (!user) return json({ error: "Ingresá para verificar tu pago." }, 401);
  if (!isSameOrigin(request.headers, request.nextUrl.protocol)) return json({ error: "Origen no permitido." }, 403);
  if (!mercadoPago()) return json({ error: "La verificación automática no está disponible. Subí el archivo del comprobante." }, 503);
  if (!(await allow(`check:${user.id}`, 6, 60_000))) return json({ error: "Hiciste muchos intentos seguidos. Esperá un minuto y probá de nuevo." }, 429);

  const { code } = await params;
  const { data: order } = await supabase.from("orders").select("id").eq("code", code.toUpperCase()).maybeSingle(); // RLS: solo el titular
  if (!order) return json({ error: messageFor("pedido_inexistente") }, 404);

  const parsed = input.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return json({ error: messageFor("datos_invalidos") }, 422);
  const { operationIds, amountCents, date, source } = parsed.data;

  const { error } = await supabase.rpc("submit_payment_check", { p_order_id: order.id, p_operation_ids: operationIds, p_amount_cents: amountCents ?? undefined, p_receipt_date: date ?? undefined, p_source: source });
  if (error) return json({ error: messageFor(error.message) }, 409);

  await runVerification(); // primer intento en el momento; si Mercado Pago todavía no lo muestra, se reintenta
  after(() => deliverPending());
  return json(await summary(supabase, order.id), 200);
}

/** La pantalla del pedido pregunta cada tanto: de paso dispara otra búsqueda (con límite de frecuencia). */
export async function GET(_request: NextRequest, { params }: Params) {
  const { supabase, user } = await getUser();
  if (!user) return json({ error: "Ingresá para ver tu pedido." }, 401);
  const { code } = await params;
  const { data: order } = await supabase.from("orders").select("id").eq("code", code.toUpperCase()).maybeSingle();
  if (!order) return json({ error: messageFor("pedido_inexistente") }, 404);
  if (await allow(`check-poll:${user.id}`, 12, 60_000)) {
    const run = await runVerification();
    if (run.confirmed) after(() => deliverPending());
  }
  return json(await summary(supabase, order.id), 200);
}
