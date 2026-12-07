import "server-only";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "../database.types";
import { browserUrl, serverUrl } from "./config";

/**
 * Cliente con la clave de SERVICIO: omite RLS. Solo para tareas del servidor ya autorizadas por la app
 * (subir comprobantes al bucket privado y firmar URLs de vida corta). Nunca se importa desde un componente cliente.
 */
export function createAdminClient() {
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!key) throw new Error("Falta SUPABASE_SECRET_KEY (solo servidor; ejecutá npm run stack:up)");
  return createClient<Database>(serverUrl(), key, { auth: { persistSession: false, autoRefreshToken: false } });
}

/** Las URLs firmadas las abre el NAVEGADOR: se reescriben a la URL pública de Supabase (no a la interna del contenedor). */
export function toBrowserUrl(signed: string): string {
  const u = new URL(signed);
  const pub = new URL(browserUrl());
  u.protocol = pub.protocol;
  u.host = pub.host;
  return u.toString();
}
