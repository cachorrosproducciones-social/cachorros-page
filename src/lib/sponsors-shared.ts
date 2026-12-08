/**
 * Reglas de los sponsors que comparten el panel (navegador) y el servidor. Sin dependencias de servidor.
 * La base vuelve a validar todo (restricciones de `public.sponsors`): esto da mensajes claros antes de llegar a ella.
 */
export const MAX_SPONSORS = 40;
export const MAX_SPONSOR_NAME = 80;
export const MAX_SPONSOR_URL = 300;

/**
 * Texto alternativo del logo: el nombre si lo hay; sin nombre, a dónde lleva su enlace (para que dos logos sin nombre no suenen
 * igual); si tampoco tiene enlace, uno genérico.
 */
export function sponsorAlt(name: string | null | undefined, url?: string | null): string {
  const n = (name ?? "").trim();
  if (n) return n;
  return url ? `Sponsor: ${sponsorLinkLabel(url)}` : "Sponsor de Cachorros Producciones";
}

export type UrlCheck = { ok: true; url: string | null } | { ok: false; error: string };

/**
 * Normaliza el enlace que escribe quien administra: vacío = sin enlace; sin esquema se completa con https://
 * («instagram.com/marca» → «https://instagram.com/marca»). Solo http(s) y con un dominio con punto: nada de
 * «javascript:», «mailto:» ni direcciones locales.
 */
export function normalizeSponsorUrl(raw: string | null | undefined): UrlCheck {
  const v = (raw ?? "").trim();
  if (!v) return { ok: true, url: null };
  if (v.length > MAX_SPONSOR_URL) return { ok: false, error: `El enlace admite hasta ${MAX_SPONSOR_URL} caracteres.` };
  const withScheme = /^[a-z][a-z0-9+.-]*:/i.test(v) ? v : `https://${v.replace(/^\/+/, "")}`;
  let u: URL;
  try { u = new URL(withScheme); } catch { return { ok: false, error: "El enlace no es una dirección válida. Pegala completa, por ejemplo https://www.instagram.com/marca" }; }
  if (u.protocol !== "https:" && u.protocol !== "http:") return { ok: false, error: "El enlace tiene que ser una página web (empieza con https://)." };
  if (!/\.[a-z]{2,}$/i.test(u.hostname) || u.username || u.password) return { ok: false, error: "El enlace no es una dirección válida. Pegala completa, por ejemplo https://www.instagram.com/marca" };
  const url = u.toString();
  if (url.length > MAX_SPONSOR_URL || /[\s<>"]/.test(url)) return { ok: false, error: "El enlace no es una dirección válida." };
  return { ok: true, url };
}

/** Dominio legible del enlace, para mostrar en el panel («instagram.com/marca»). */
export function sponsorLinkLabel(url: string): string {
  try {
    const u = new URL(url);
    const path = u.pathname === "/" ? "" : u.pathname.replace(/\/$/, "");
    return `${u.hostname.replace(/^www\./, "")}${path}`;
  } catch { return url; }
}

/** Nombre: vacío se guarda como «sin nombre»; si hay, entre 1 y 80 caracteres. */
export function normalizeSponsorName(raw: string | null | undefined): { ok: true; name: string | null } | { ok: false; error: string } {
  const v = (raw ?? "").trim().replace(/\s+/g, " ");
  if (!v) return { ok: true, name: null };
  if (v.length > MAX_SPONSOR_NAME) return { ok: false, error: `El nombre admite hasta ${MAX_SPONSOR_NAME} caracteres.` };
  return { ok: true, name: v };
}
