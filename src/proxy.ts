import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { cookieNameFor, publishableKey, serverUrl, STAFF_PATHS } from "@/lib/supabase/config";

/**
 * Dos tareas por pedido (Next 16: `proxy` reemplaza a `middleware`):
 *  1. Política de seguridad de contenido (CSP) con un nonce NUEVO por pedido: ningún script en línea corre sin él.
 *  2. En las rutas con sesión, refrescar la sesión de Supabase (getClaims: sin viaje a Auth cuando la firma es asimétrica) y reescribir las cookies.
 * No decide acceso: eso lo hace cada ruta con getUser().
 */

const SESSION_PATHS = /^\/(cuenta|comprar|auth|ingresar|registro|recuperar|admin|puerta)(\/|$)/;

function originOf(url: string | undefined): string {
  try { return url ? new URL(url).origin : ""; } catch { return ""; }
}

export function buildCsp(nonce: string, dev: boolean, extraConnect = ""): string {
  const supabase = originOf(process.env.NEXT_PUBLIC_SUPABASE_URL);
  const d = [
    "default-src 'self'",
    // 'strict-dynamic': los scripts que cargan los scripts con nonce también corren; el resto, no. 'unsafe-eval' solo en desarrollo.
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${dev ? " 'unsafe-eval'" : ""}`,
    // Estilos en línea: React/Motion escriben atributos style. No habilitan ejecución de scripts.
    "style-src 'self' 'unsafe-inline'",
    `img-src 'self' data: blob: ${supabase}`.trim(),
    "font-src 'self'",
    `connect-src 'self' ${supabase}${dev ? " ws: wss:" : ""}${extraConnect ? ` ${extraConnect}` : ""}`.trim(),
    // Videos de la galería: se reproducen desde el bucket público de Supabase.
    `media-src 'self' blob: ${supabase}`.trim(),
    "worker-src 'self' blob:",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ];
  // upgrade-insecure-requests y HSTS se definen en el despliegue HTTPS (F07); activarlos acá rompería el entorno local en HTTP.
  return d.filter(Boolean).join("; ");
}

export async function proxy(request: NextRequest) {
  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  // El panel sube archivos directo a Google Drive. Vale para todo /admin porque al navegar dentro del panel se conserva la política del primer documento.
  const drive = /^\/admin(\/|$)/.test(request.nextUrl.pathname) ? "https://www.googleapis.com" : "";
  const csp = buildCsp(nonce, process.env.NODE_ENV !== "production", drive);

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("Content-Security-Policy", csp); // Next toma el nonce de acá para sus propios scripts

  let response = NextResponse.next({ request: { headers: requestHeaders } });

  if (SESSION_PATHS.test(request.nextUrl.pathname)) {
    // Cada zona refresca SOLO su propia sesión: el panel la del personal, el sitio la de compradores.
    const scope = STAFF_PATHS.test(request.nextUrl.pathname) ? "staff" : "site";
    const supabase = createServerClient(serverUrl(), publishableKey(), {
      cookieOptions: { name: cookieNameFor(scope) },
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll(toSet, headers) {
          toSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request: { headers: requestHeaders } });
          toSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
          Object.entries(headers).forEach(([k, v]) => response.headers.set(k, v));
        },
      },
    });
    // Refresca el token si está por vencer (getSession interno) y verifica la firma. Con claves de firma asimétricas (ES256, el caso
    // de producción) es local y sin red; con clave simétrica cae a getUser. El proxy no decide acceso: cada pantalla valida con getUser().
    await supabase.auth.getClaims();
  }

  response.headers.set("Content-Security-Policy", csp);
  return response;
}

export const config = {
  // Todas las páginas; sin recursos estáticos ni prefetch (los prefetch no ejecutan scripts).
  matcher: [{ source: "/((?!_next/static|_next/image|favicon.ico|brand/|media/|ocr/).*)", missing: [{ type: "header", key: "next-router-prefetch" }, { type: "header", key: "purpose", value: "prefetch" }] }],
};
