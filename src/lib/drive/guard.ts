import "server-only";
import { NextResponse, type NextRequest } from "next/server";
import { isSameOrigin, requestOrigin } from "../origin";
import { allow } from "../rate-limit";
import { getStaffUser } from "../supabase/server";

export const json = (body: Record<string, unknown>, status: number) => NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });
export const originOf = (request: NextRequest) => requestOrigin(request.headers, request.nextUrl.protocol) ?? request.nextUrl.origin;

/** Solo administración, desde nuestro propio sitio y con límite de frecuencia. */
export async function adminOnly(request: NextRequest, limitKey: string): Promise<{ userId: string } | { response: NextResponse }> {
  if (request.method !== "GET" && !isSameOrigin(request.headers, request.nextUrl.protocol)) return { response: json({ error: "Origen no permitido." }, 403) };
  const { supabase, user } = await getStaffUser();
  if (!user) return { response: json({ error: "Ingresá para usar Drive." }, 401) };
  const { data: roles } = await supabase.from("staff_roles").select("role");
  if (!(roles ?? []).some((r) => r.role === "admin")) return { response: json({ error: "No tenés permiso para esto." }, 403) };
  if (!(await allow(`drive:${limitKey}:${user.id}`, 60, 60_000))) return { response: json({ error: "Demasiados pedidos seguidos. Esperá un minuto." }, 429) };
  return { userId: user.id };
}
