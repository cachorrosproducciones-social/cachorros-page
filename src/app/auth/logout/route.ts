import { NextResponse, type NextRequest } from "next/server";
import { safeNext } from "@/lib/auth";
import { isSameOrigin, requestOrigin } from "@/lib/origin";
import { createClient } from "@/lib/supabase/server";

/**
 * Cerrar la sesión de COMPRADOR del sitio. Solo POST (un enlace GET podría dispararse desde otro sitio) y solo desde nuestro propio sitio.
 * scope "local": cierra esta sesión y no las demás de la misma cuenta (p. ej. la del panel, que vive en otra cookie: ver /admin/salir).
 */
export async function POST(request: NextRequest) {
  if (!isSameOrigin(request.headers, request.nextUrl.protocol)) return new NextResponse("Origen no permitido", { status: 403 });
  const supabase = await createClient();
  await supabase.auth.signOut({ scope: "local" });
  // Se vuelve a la portada por la MISMA dirección con la que se entró (la cookie de sesión es por host: 127.0.0.1 y localhost no la comparten).
  const back = requestOrigin(request.headers, request.nextUrl.protocol) ?? process.env.NEXT_PUBLIC_SITE_URL ?? request.nextUrl.origin;
  const form = await request.formData().catch(() => null);
  const dest = safeNext(String(form?.get("next") ?? ""), "/");
  return NextResponse.redirect(new URL(dest, back), 303);
}
