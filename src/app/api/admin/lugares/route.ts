import { NextResponse, type NextRequest } from "next/server";
import { isSameOrigin } from "@/lib/origin";
import { allow } from "@/lib/rate-limit";
import { getStaffUser } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const json = (body: Record<string, unknown>, status = 200) => NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });
const PLACES = "https://places.googleapis.com/v1";
const TOKEN = /^[0-9a-zA-Z-]{8,64}$/;
const PLACE_ID = /^[0-9A-Za-z_-]{10,200}$/;

type Component = { longText?: string; types?: string[] };

/**
 * Busca lugares con Google Places (New) para el campo «Dirección del salón». La clave (`GOOGLE_MAPS_API_KEY`) vive solo en el
 * servidor: el navegador nunca la ve ni carga scripts de Google (la CSP con nonce no lo permitiría).
 * - `?q=texto&token=…` → sugerencias. - `?placeId=…&token=…` → nombre, ciudad y dirección del lugar elegido (cierra la sesión de cobro).
 * Sin clave configurada responde `configured: false` y el formulario funciona como texto libre. Solo administración.
 */
export async function GET(request: NextRequest) {
  if (!isSameOrigin(request.headers, request.nextUrl.protocol)) return json({ error: "Origen no permitido." }, 403);
  const { supabase, user } = await getStaffUser();
  if (!user) return json({ error: "Ingresá para buscar direcciones." }, 401);
  const { data: roles } = await supabase.from("staff_roles").select("role");
  if (!(roles ?? []).some((r) => r.role === "admin")) return json({ error: "No tenés permiso." }, 403);

  const key = process.env.GOOGLE_MAPS_API_KEY;
  if (!key) return json({ configured: false, items: [] });
  if (!(await allow(`places:${user.id}`, 120, 60_000))) return json({ error: "Demasiadas búsquedas seguidas. Esperá un momento." }, 429);

  const token = request.nextUrl.searchParams.get("token") ?? "";
  if (!TOKEN.test(token)) return json({ error: "Pedido inválido." }, 400);
  const placeId = request.nextUrl.searchParams.get("placeId");

  try {
    if (placeId) {
      if (!PLACE_ID.test(placeId)) return json({ error: "Pedido inválido." }, 400);
      const res = await fetch(`${PLACES}/places/${encodeURIComponent(placeId)}?languageCode=es&sessionToken=${encodeURIComponent(token)}`, {
        headers: { "X-Goog-Api-Key": key, "X-Goog-FieldMask": "displayName,formattedAddress,addressComponents" },
        cache: "no-store",
      });
      if (!res.ok) return json({ error: "No pudimos leer ese lugar. Probá de nuevo." }, 502);
      const p = (await res.json()) as { displayName?: { text?: string }; formattedAddress?: string; addressComponents?: Component[] };
      const part = (type: string) => p.addressComponents?.find((c) => c.types?.includes(type))?.longText;
      const city = part("locality") ?? part("administrative_area_level_2") ?? part("administrative_area_level_1") ?? "";
      return json({ name: p.displayName?.text ?? "", city, address: p.formattedAddress ?? "" });
    }

    const q = (request.nextUrl.searchParams.get("q") ?? "").trim().slice(0, 120);
    if (q.length < 3) return json({ configured: true, items: [] });
    const res = await fetch(`${PLACES}/places:autocomplete`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Goog-Api-Key": key, "X-Goog-FieldMask": "suggestions.placePrediction.placeId,suggestions.placePrediction.structuredFormat" },
      body: JSON.stringify({
        input: q, languageCode: "es", includedRegionCodes: ["ar"], sessionToken: token,
        locationBias: { circle: { center: { latitude: -31.65, longitude: -64.43 }, radius: 50000 } }, // Alta Gracia, Córdoba
      }),
      cache: "no-store",
    });
    if (!res.ok) return json({ error: "No pudimos buscar direcciones ahora. Podés escribirla a mano." }, 502);
    const data = (await res.json()) as { suggestions?: { placePrediction?: { placeId: string; structuredFormat?: { mainText?: { text?: string }; secondaryText?: { text?: string } } } }[] };
    const items = (data.suggestions ?? []).flatMap((s) => s.placePrediction ? [{
      placeId: s.placePrediction.placeId,
      main: s.placePrediction.structuredFormat?.mainText?.text ?? "",
      secondary: s.placePrediction.structuredFormat?.secondaryText?.text ?? "",
    }] : []).slice(0, 6);
    return json({ configured: true, items });
  } catch {
    return json({ error: "No pudimos conectar con el buscador. Podés escribir la dirección a mano." }, 502);
  }
}
