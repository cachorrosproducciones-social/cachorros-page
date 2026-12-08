import { randomUUID } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { GALLERY_BUCKET, GALLERY_LIMITS } from "@/lib/gallery";
import { messageFor } from "@/lib/orders";
import { isSameOrigin } from "@/lib/origin";
import { allow } from "@/lib/rate-limit";
import { createAdminClient } from "@/lib/supabase/admin";
import { getStaffUser } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const json = (body: Record<string, unknown>, status: number) => NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });

const EXT: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "video/mp4": "mp4", "video/webm": "webm" };

/**
 * Paso 1 de la subida a la galería: entrega URLs firmadas de UN uso para subir directo al bucket, bajo «pending/» (los videos no
 * pasan por este servidor). Solo administración. Nada queda en la galería hasta el paso 2 (POST /api/admin/galeria), que comprueba
 * el contenido real. Para un video entrega dos lugares: el video y su cuadro fijo (JPG).
 */
export async function POST(request: NextRequest) {
  if (!isSameOrigin(request.headers, request.nextUrl.protocol)) return json({ error: "Origen no permitido." }, 403);
  const { supabase, user } = await getStaffUser();
  if (!user) return json({ error: "Ingresá para subir archivos." }, 401);
  const { data: roles } = await supabase.from("staff_roles").select("role");
  if (!(roles ?? []).some((r) => r.role === "admin")) return json({ error: messageFor("sin_permiso") }, 403);
  if (!(await allow(`gal:${user.id}`, 40, 60_000))) return json({ error: "Subiste muchos archivos seguidos. Esperá un minuto y probá de nuevo." }, 429);

  let kind = "", mime = "", size = 0;
  try {
    const body = (await request.json()) as { kind?: unknown; mime?: unknown; size?: unknown };
    kind = String(body.kind ?? ""); mime = String(body.mime ?? ""); size = Number(body.size ?? 0);
  } catch { return json({ error: "Pedido inválido." }, 400); }

  const isVideo = kind === "video";
  if (!(kind === "image" || isVideo) || !EXT[mime] || mime.startsWith("video/") !== isVideo) {
    return json({ error: isVideo ? "Ese formato de video no sirve. Subí un MP4 o un WebM." : "Ese formato no sirve. Subí una imagen JPG, PNG o WebP." }, 415);
  }
  const max = isVideo ? GALLERY_LIMITS.videoBytes : GALLERY_LIMITS.imageBytes;
  if (!Number.isFinite(size) || size <= 0) return json({ error: "El archivo está vacío." }, 400);
  if (size > max) return json({ error: isVideo ? "El video pesa más de 50 MB. Recortalo o exportalo a 720p." : "La imagen pesa más de 5 MB." }, 413);

  const admin = createAdminClient();
  const paths = [`pending/${randomUUID()}.${EXT[mime]}`, ...(isVideo ? [`pending/${randomUUID()}.jpg`] : [])];
  const uploads: { path: string; token: string }[] = [];
  for (const path of paths) {
    const { data, error } = await admin.storage.from(GALLERY_BUCKET).createSignedUploadUrl(path);
    if (error || !data) return json({ error: "No pudimos preparar la subida. Probá de nuevo." }, 502);
    uploads.push({ path: data.path, token: data.token });
  }
  return json({ file: uploads[0], poster: uploads[1] ?? null }, 200);
}
