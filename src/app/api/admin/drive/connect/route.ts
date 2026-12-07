import { randomBytes } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { authUrl } from "@/lib/drive/google";
import { adminOnly, originOf } from "@/lib/drive/guard";
import { driveConfig } from "@/lib/drive/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Inicia el permiso de Google. El `state` aleatorio queda en una cookie httpOnly y se exige al volver. */
export async function GET(request: NextRequest) {
  const who = await adminOnly(request, "connect");
  if ("response" in who) return who.response;
  const here = originOf(request);
  const back = (code: string) => NextResponse.redirect(new URL(`/admin/drive?error=${code}`, here));
  const cfg = driveConfig();
  if (!cfg.ok) return back("sin_configurar");
  // Las cookies son por dirección: hay que empezar desde la misma en la que Google va a devolver (localhost ≠ 127.0.0.1).
  if (new URL(cfg.config.redirectUri).host !== new URL(here).host) return back("direccion");
  const state = randomBytes(24).toString("base64url");
  const res = NextResponse.redirect(authUrl(cfg.config, state));
  res.cookies.set("drive_state", state, { httpOnly: true, sameSite: "lax", secure: here.startsWith("https:"), path: "/api/admin/drive", maxAge: 600 });
  return res;
}
