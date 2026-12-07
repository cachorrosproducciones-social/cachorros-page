import { NextResponse, type NextRequest } from "next/server";
import { open } from "@/lib/drive/crypto";
import { revoke } from "@/lib/drive/google";
import { adminOnly, originOf } from "@/lib/drive/guard";
import { driveConfig, driveLog, getConnection } from "@/lib/drive/server";
import { createAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Revoca el permiso en Google y olvida el token. Los archivos de Drive NO se tocan. */
export async function POST(request: NextRequest) {
  const who = await adminOnly(request, "disconnect");
  if ("response" in who) return who.response;
  const row = await getConnection();
  const cfg = driveConfig();
  // Si Google no responde (o cambió la clave), igual se olvida el token local.
  if (row && cfg.ok) await Promise.resolve().then(() => revoke(open(row.refresh_token_enc, cfg.config.tokenKey))).catch(() => undefined);
  const { error } = await createAdminClient().from("drive_connection").delete().eq("id", true);
  if (!error) await driveLog(who.userId, "drive_desconectado");
  return NextResponse.redirect(new URL(`/admin/drive?${error ? "error=guardar" : "ok=desconectado"}`, originOf(request)), 303);
}
