import "server-only";

/** Valor de ejemplo que deja `.env.local`: mientras siga así, la verificación está apagada. */
export const PLACEHOLDER_TOKEN = "APP_USR-pegar-aca-tu-access-token";

const OFFICIAL = "https://api.mercadopago.com";
const LOCAL_HOSTS = new Set(["127.0.0.1", "localhost", "host.docker.internal"]);

/** Otra dirección solo se acepta si es de esta máquina (simulador de las pruebas): el token nunca sale hacia un tercero. */
function apiUrl(): string {
  const raw = process.env.MERCADOPAGO_API_URL;
  if (!raw) return OFFICIAL;
  try { return LOCAL_HOSTS.has(new URL(raw).hostname) ? raw.replace(/\/$/, "") : OFFICIAL; } catch { return OFFICIAL; }
}

export function mercadoPago(): { token: string; apiUrl: string; autoConfirm: boolean } | null {
  const token = process.env.MERCADOPAGO_ACCESS_TOKEN?.trim();
  if (!token || token === PLACEHOLDER_TOKEN) return null;
  // «off» (por defecto) = modo sombra: se busca y se sugiere, pero confirma una persona.
  return { token, apiUrl: apiUrl(), autoConfirm: process.env.MERCADOPAGO_AUTO_CONFIRM === "on" };
}
