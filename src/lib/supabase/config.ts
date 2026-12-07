/**
 * Nombre FIJO de la cookie de sesión, idéntico en navegador, servidor y proxy.
 * Sin esto, @supabase/ssr lo deriva del host de la URL y, con dos URL distintas (127.0.0.1 en el navegador y
 * host.docker.internal en el contenedor), cada lado leería una cookie diferente y la sesión «desaparecería».
 */
export const AUTH_COOKIE_NAME = "sb-cachorros-auth-token";

/**
 * Sesión del PERSONAL (panel /admin y puerta), en una cookie aparte de la de los compradores. Así las dos no se pisan:
 * ingresar o salir del panel no toca la sesión del sitio y viceversa (aunque sean la misma persona en el mismo navegador).
 */
export const STAFF_COOKIE_NAME = "sb-cachorros-staff-token";

/** Qué sesión usa una pieza: la del sitio público (compradores) o la del panel (personal). */
export type SessionScope = "site" | "staff";
export const cookieNameFor = (scope: SessionScope) => (scope === "staff" ? STAFF_COOKIE_NAME : AUTH_COOKIE_NAME);

/** Rutas que trabajan con la sesión del personal. Todo lo demás usa la del sitio. */
export const STAFF_PATHS = /^\/(admin|puerta|api\/admin)(\/|$)/;

/** URL que alcanza el NAVEGADOR. */
export function browserUrl(): string {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!url) throw new Error("Falta NEXT_PUBLIC_SUPABASE_URL (ejecutá npm run stack:up)");
  return url;
}

/** URL que alcanza el SERVIDOR de Next (en Docker, la puerta de enlace del host). */
export function serverUrl(): string {
  return process.env.SUPABASE_URL_INTERNAL ?? browserUrl();
}

export function publishableKey(): string {
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!key) throw new Error("Falta NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY (ejecutá npm run stack:up)");
  return key;
}
