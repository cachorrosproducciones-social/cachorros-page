import { NextResponse, type NextRequest } from "next/server";
import { safeNext } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

/**
 * Destino de los enlaces de correo (confirmación y recuperación). Canjea el código PKCE por la sesión
 * y vuelve a una ruta interna segura. La base de la redirección sale de la configuración, no del Host recibido.
 */
export async function GET(request: NextRequest) {
  const base = process.env.NEXT_PUBLIC_SITE_URL ?? request.nextUrl.origin;
  const code = request.nextUrl.searchParams.get("code");
  const next = safeNext(request.nextUrl.searchParams.get("next"));

  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(new URL(next, base));
  }
  return NextResponse.redirect(new URL("/ingresar?aviso=enlace-invalido", base));
}
