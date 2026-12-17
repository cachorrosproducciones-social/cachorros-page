import { randomUUID } from "node:crypto";
import { after, NextResponse, type NextRequest } from "next/server";
import { deliverPending } from "@/lib/mail";
import { checkProof, MAX_PROOF_BYTES, PROOF_ERRORS } from "@/lib/files";
import { messageFor } from "@/lib/orders";
import { isSameOrigin } from "@/lib/origin";
import { allow } from "@/lib/rate-limit";
import { createAdminClient } from "@/lib/supabase/admin";
import { getUser } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const json = (body: Record<string, unknown>, status: number) => NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });

/**
 * Carga del comprobante (REQ-04). Orden de defensas: sesión → pertenencia del pedido (RLS) → frecuencia → tamaño →
 * tipo real y carga completa por contenido → nombre generado por el servidor → bucket PRIVADO → registro atómico en la base.
 * Si el registro falla, se borra el objeto subido (sin archivos huérfanos). No se registra el contenido ni el nombre original.
 */
export async function POST(request: NextRequest, { params }: { params: Promise<{ code: string }> }) {
  const { supabase, user } = await getUser();
  if (!user) return json({ error: "Ingresá para subir el comprobante." }, 401);

  // Origen: una mutación con sesión solo desde nuestro sitio.
  if (!isSameOrigin(request.headers, request.nextUrl.protocol)) return json({ error: "Origen no permitido." }, 403);

  if (!(await allow(`proof:${user.id}`, 6, 60_000))) return json({ error: "Hiciste muchos intentos seguidos. Esperá un minuto y probá de nuevo." }, 429);

  const { code } = await params;
  const { data: order } = await supabase.from("orders").select("id, status").eq("code", code.toUpperCase()).maybeSingle(); // RLS: solo el titular
  if (!order) return json({ error: messageFor("pedido_inexistente") }, 404);
  // «en_revision» solo sin archivo previo, y «confirmado» solo si se confirmó por importe: lo decide la base.
  if (!["reservado", "vencido", "observado", "en_revision", "confirmado"].includes(order.status)) return json({ error: messageFor("estado_invalido") }, 409);

  const declared = Number(request.headers.get("content-length") ?? 0);
  if (declared > MAX_PROOF_BYTES + 64 * 1024) return json({ error: PROOF_ERRORS.demasiado_grande }, 413);

  let file: FormDataEntryValue | null;
  let operation: FormDataEntryValue | null;
  try { const form = await request.formData(); file = form.get("file"); operation = form.get("operationId"); } catch { return json({ error: "No pudimos leer el archivo. Probá de nuevo." }, 400); }
  // Número de operación (opcional): lo copia el comprador de su comprobante. Solo letras, números, punto, guion y guion bajo.
  const operationId = typeof operation === "string" && operation.trim() ? operation.trim() : null;
  if (operationId && !/^[0-9A-Za-z._-]{4,40}$/.test(operationId)) return json({ error: "El número de operación solo puede tener letras, números, puntos y guiones (4 a 40 caracteres)." }, 422);
  if (!(file instanceof File)) return json({ error: PROOF_ERRORS.vacio }, 400);
  if (file.size > MAX_PROOF_BYTES) return json({ error: PROOF_ERRORS.demasiado_grande }, 413);

  const bytes = new Uint8Array(await file.arrayBuffer());
  const check = checkProof(bytes);
  if (!check.ok) return json({ error: PROOF_ERRORS[check.reason] }, check.reason === "tipo_no_permitido" ? 415 : check.reason === "demasiado_grande" ? 413 : 422);

  const path = `${order.id}/${randomUUID()}.${check.kind.ext}`; // nombre propio: el original se descarta
  const admin = createAdminClient();
  const up = await admin.storage.from("comprobantes").upload(path, bytes, { contentType: check.kind.mime, upsert: false });
  if (up.error) return json({ error: "No pudimos guardar el archivo. Tu reserva sigue vigente: probá de nuevo." }, 502);

  const { data: status, error } = await supabase.rpc("attach_payment_proof", {
    p_order_id: order.id,
    p_storage_path: path,
    p_mime_type: check.kind.mime,
    p_size_bytes: bytes.length,
    p_declared_at: new Date().toISOString(),
    p_operation_id: operationId ?? undefined,
  });
  if (error || !status) {
    await admin.storage.from("comprobantes").remove([path]); // carga fallida: no queda archivo parcial
    return json({ error: messageFor(error?.message) }, 409);
  }
  after(() => deliverPending()); // el aviso ya está encolado; se intenta enviar sin demorar la respuesta
  return json({ status }, 200);
}
