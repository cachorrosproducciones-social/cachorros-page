/**
 * Protección de origen para mutaciones con sesión (CSRF): una solicitud del navegador solo se acepta si viene de NUESTRO propio sitio.
 *
 * «Nuestro sitio» es el host con el que se está sirviendo esta solicitud (cabecera Host o, detrás de un proxy, X-Forwarded-Host),
 * no una dirección fija: así funciona igual por 127.0.0.1, localhost, la IP de la red local o el dominio definitivo. Un sitio ajeno
 * no puede falsificar a la vez el Origin y el Host de una petición hecha desde el navegador de la víctima.
 * Sin cabecera Origin (herramientas, no navegadores) se acepta, como antes: el control de sesión sigue aplicando.
 */
type HeaderBag = { get(name: string): string | null };

/** Origen (esquema + host) con el que el visitante llegó a esta solicitud. */
export function requestOrigin(headers: HeaderBag, fallbackProtocol = "http"): string | null {
  const host = (headers.get("x-forwarded-host") ?? headers.get("host"))?.split(",")[0]?.trim();
  if (!host) return null;
  const proto = (headers.get("x-forwarded-proto")?.split(",")[0]?.trim() || fallbackProtocol).replace(/:$/, "");
  return `${proto}://${host}`;
}

export function isSameOrigin(headers: HeaderBag, fallbackProtocol = "http"): boolean {
  const origin = headers.get("origin");
  if (!origin) return true;
  let theirs: URL;
  try { theirs = new URL(origin); } catch { return false; }
  const ours = requestOrigin(headers, fallbackProtocol);
  if (!ours) return false;
  return theirs.host === new URL(ours).host;
}
