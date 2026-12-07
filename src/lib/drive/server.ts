import "server-only";
import { createAdminClient } from "../supabase/admin";
import { open } from "./crypto";
import { DriveError, refreshAccess, type OAuthClient } from "./google";

export type DriveConfig = OAuthClient & { tokenKey: string };

/** Variables de servidor. Si falta alguna, se informa CUÁL (el nombre, nunca el valor). */
export function driveConfig(): { ok: true; config: DriveConfig } | { ok: false; missing: string[] } {
  const env = {
    GOOGLE_CLIENT_ID: process.env.GOOGLE_CLIENT_ID,
    GOOGLE_CLIENT_SECRET: process.env.GOOGLE_CLIENT_SECRET,
    GOOGLE_REDIRECT_URI: process.env.GOOGLE_REDIRECT_URI,
    GOOGLE_TOKEN_KEY: process.env.GOOGLE_TOKEN_KEY,
  };
  const missing = Object.entries(env).filter(([, v]) => !v).map(([k]) => k);
  if (missing.length) return { ok: false, missing };
  return { ok: true, config: { clientId: env.GOOGLE_CLIENT_ID!, clientSecret: env.GOOGLE_CLIENT_SECRET!, redirectUri: env.GOOGLE_REDIRECT_URI!, tokenKey: env.GOOGLE_TOKEN_KEY! } };
}

export async function getConnection() {
  const { data, error } = await createAdminClient().from("drive_connection").select("refresh_token_enc, root_folder_id, account_email").maybeSingle();
  if (error) throw new Error(`No se pudo leer la conexión de Drive: ${error.message}`);
  return data;
}

export async function driveLog(actor: string, action: "drive_conectado" | "drive_desconectado" | "drive_carpeta_creada" | "drive_subida_iniciada", detail: Record<string, string | number> = {}) {
  const { error } = await createAdminClient().rpc("drive_log", { p_actor: actor, p_action: action, p_detail: detail });
  if (error) console.error("drive_log:", error.message);
}

/**
 * Sesión de Drive lista para usar, o el motivo por el que no se puede:
 * «sin_configurar» (faltan variables), «sin_conectar», «vencida» (Google ya no acepta el token: reconectar).
 */
export async function driveSession(): Promise<
  | { ok: true; access: string; rootId: string; email: string | null }
  | { ok: false; reason: "sin_configurar" | "sin_conectar" | "vencida"; missing?: string[] }
> {
  const cfg = driveConfig();
  if (!cfg.ok) return { ok: false, reason: "sin_configurar", missing: cfg.missing };
  const row = await getConnection();
  if (!row) return { ok: false, reason: "sin_conectar" };
  let refreshToken: string;
  // Si no se puede descifrar es que cambió GOOGLE_TOKEN_KEY: se resuelve reconectando.
  try { refreshToken = open(row.refresh_token_enc, cfg.config.tokenKey); } catch { return { ok: false, reason: "vencida" }; }
  try {
    const token = await refreshAccess(cfg.config, refreshToken);
    return { ok: true, access: token.access_token, rootId: row.root_folder_id, email: row.account_email };
  } catch (e) {
    // invalid_grant = acceso revocado o vencido. Cualquier otro fallo (red, Google caído) se propaga.
    if (e instanceof DriveError && e.reason === "invalid_grant") return { ok: false, reason: "vencida" };
    throw e;
  }
}
