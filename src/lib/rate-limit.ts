import "server-only";
import { headers } from "next/headers";
import { createAdminClient } from "./supabase/admin";

/**
 * Límite de frecuencia COMPARTIDO: el contador vive en Postgres (`rate_limit_hit`, ventana fija por clave), así que vale lo
 * mismo con una instancia, varias o funciones sin estado. Si la base no responde se cae a un contador en memoria: el límite
 * se degrada, el servicio no se corta (y si la base cae, el resto de la app tampoco funcionaría).
 */
const fallback = new Map<string, number[]>();

function memoryAllow(key: string, limit: number, windowMs: number, now = Date.now()): boolean {
  const recent = (fallback.get(key) ?? []).filter((t) => now - t < windowMs);
  if (recent.length >= limit) { fallback.set(key, recent); return false; }
  recent.push(now);
  fallback.set(key, recent);
  if (fallback.size > 5000) for (const [k, v] of fallback) if (v.every((t) => now - t >= windowMs)) fallback.delete(k);
  return true;
}

export async function allow(key: string, limit: number, windowMs: number): Promise<boolean> {
  try {
    const { data, error } = await createAdminClient().rpc("rate_limit_hit", { p_key: key, p_limit: limit, p_window_seconds: Math.max(1, Math.round(windowMs / 1000)) });
    if (error || data === null) throw new Error(error?.message ?? "sin respuesta");
    return data;
  } catch {
    return memoryAllow(key, limit, windowMs);
  }
}

/**
 * Origen del pedido para limitar por IP. Solo se confía en cabeceras que pone la PLATAFORMA (Netlify:
 * `x-nf-client-connection-ip`); `x-forwarded-for` lo puede fijar cualquiera y solo se usa como último recurso.
 */
export async function clientKey(): Promise<string> {
  const h = await headers();
  return h.get("x-nf-client-connection-ip") ?? h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "desconocido";
}
