import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/**
 * Salud de la app y alcance de Supabase DESDE el proceso de Next (contenedor o host).
 * No expone claves ni cuerpos de respuesta.
 */
export async function GET() {
  const internal = process.env.SUPABASE_URL_INTERNAL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  let supabase: "ok" | "unreachable" | "not_configured" = "not_configured";
  if (internal && key) {
    try {
      const res = await fetch(`${internal}/auth/v1/health`, {
        headers: { apikey: key },
        signal: AbortSignal.timeout(3000),
        cache: "no-store",
      });
      supabase = res.ok ? "ok" : "unreachable";
    } catch {
      supabase = "unreachable";
    }
  }
  const ok = supabase !== "unreachable";
  return NextResponse.json({ app: "ok", supabase }, { status: ok ? 200 : 503 });
}
