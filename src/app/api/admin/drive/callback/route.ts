import { NextResponse, type NextRequest } from "next/server";
import { seal } from "@/lib/drive/crypto";
import { accountEmail, DRIVE_SCOPE, ensureRootFolder, exchangeCode, getItem } from "@/lib/drive/google";
import { adminOnly, originOf } from "@/lib/drive/guard";
import { FOLDER_MIME } from "@/lib/drive/rules";
import { configuredRootId, driveConfig, driveLog } from "@/lib/drive/server";
import { createAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Vuelta de Google: comprueba state y sesión de admin, canjea el código, crea la carpeta raíz y guarda el token CIFRADO. */
export async function GET(request: NextRequest) {
  const who = await adminOnly(request, "callback");
  if ("response" in who) return who.response;
  const here = originOf(request);
  const done = (query: string) => {
    const res = NextResponse.redirect(new URL(`/admin/drive?${query}`, here));
    res.cookies.set("drive_state", "", { path: "/api/admin/drive", maxAge: 0 });
    return res;
  };
  const q = request.nextUrl.searchParams;
  if (q.get("error")) return done("error=rechazado");
  const state = q.get("state");
  const code = q.get("code");
  if (!code || !state || state !== request.cookies.get("drive_state")?.value) return done("error=estado");
  const cfg = driveConfig();
  if (!cfg.ok) return done("error=sin_configurar");
  // Google deja destildar permisos: sin el de Drive no sirve.
  if (!(q.get("scope") ?? "").split(" ").includes(DRIVE_SCOPE)) return done("error=permiso");
  try {
    const token = await exchangeCode(cfg.config, code);
    if (!token.refresh_token) return done("error=sin_token");
    // Carpeta fijada por el propietario: debe existir, ser una carpeta y ser accesible con esta cuenta.
    const fixed = configuredRootId();
    if (fixed && (await getItem(token.access_token, fixed).catch(() => null))?.mimeType !== FOLDER_MIME) return done("error=carpeta");
    const rootId = fixed ?? (await ensureRootFolder(token.access_token));
    const email = await accountEmail(token.access_token).catch(() => null);
    const { error } = await createAdminClient().from("drive_connection").upsert({
      id: true,
      refresh_token_enc: seal(token.refresh_token, cfg.config.tokenKey),
      root_folder_id: rootId,
      account_email: email,
      connected_by: who.userId,
      connected_at: new Date().toISOString(),
    });
    if (error) return done("error=guardar");
    await driveLog(who.userId, "drive_conectado");
    return done("ok=conectado");
  } catch (e) {
    console.error("drive callback:", e instanceof Error ? e.message : "error"); // sin códigos ni tokens
    return done("error=google");
  }
}
