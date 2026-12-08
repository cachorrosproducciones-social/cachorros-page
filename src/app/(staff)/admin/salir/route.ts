import { NextResponse, type NextRequest } from "next/server";
import { isSameOrigin, requestOrigin } from "@/lib/origin";
import { createClient } from "@/lib/supabase/server";

/**
 * Cerrar la sesión del PANEL. Solo POST y solo desde nuestro propio sitio. Cierra únicamente la sesión del personal
 * (scope "local": este dispositivo y esta cookie): la sesión de comprador del sitio, si la hay, sigue abierta.
 */
export async function POST(request: NextRequest) {
  if (!isSameOrigin(request.headers, request.nextUrl.protocol)) return new NextResponse("Origen no permitido", { status: 403 });
  const supabase = await createClient("staff");
  await supabase.auth.signOut({ scope: "local" });
  // Se vuelve por la MISMA dirección con la que se entró (la cookie es por host: 127.0.0.1 y localhost no la comparten).
  const back = requestOrigin(request.headers, request.nextUrl.protocol) ?? process.env.NEXT_PUBLIC_SITE_URL ?? request.nextUrl.origin;
  // Solo dos destinos posibles (nada que venga del formulario se usa como dirección): la puerta vuelve a su propio ingreso.
  const to = (await request.formData().catch(() => null))?.get("next") === "/puerta" ? "/puerta" : "/admin/ingresar";
  return NextResponse.redirect(new URL(to, back), 303);
}
