import { NextResponse, type NextRequest } from "next/server";
import { createAdminClient, toBrowserUrl } from "@/lib/supabase/admin";
import { getStaffUser, getUser } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Abre el último comprobante de un pedido con una URL firmada de 60 segundos, emitida DESPUÉS de autorizar.
 * La autorización la decide la RLS de payment_proofs: el titular ve el suyo y el personal de pagos/administración los de su alcance.
 * El resto recibe 404 (no se revela si existe).
 *
 * Esta ruta la usan DOS públicos con sesiones separadas: el personal (panel, cookie del personal) y el comprador (su propio
 * comprobante desde el detalle de su pedido, cookie del sitio). Se prueba primero la sesión del personal y, si no hay, la del comprador;
 * en ambos casos la base decide qué comprobantes se ven, así que una sesión no amplía lo que puede ver la otra.
 */
export async function GET(_request: NextRequest, { params }: { params: Promise<{ code: string }> }) {
  const staff = await getStaffUser();
  const { supabase, user } = staff.user ? staff : await getUser();
  if (!user) return new NextResponse("No autorizado", { status: 401 });

  const { code } = await params;
  const { data } = await supabase
    .from("payment_proofs")
    .select("storage_path, orders!inner(code)")
    .eq("orders.code", code.toUpperCase())
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (!data) return new NextResponse("No encontrado", { status: 404 });

  const { data: signed, error } = await createAdminClient().storage.from("comprobantes").createSignedUrl(data.storage_path, 60);
  if (error || !signed) return new NextResponse("No disponible", { status: 502 });

  const res = NextResponse.redirect(toBrowserUrl(signed.signedUrl), 302);
  res.headers.set("Cache-Control", "no-store");
  res.headers.set("Referrer-Policy", "no-referrer");
  return res;
}
