import { randomUUID } from "node:crypto";
import { revalidateTag } from "next/cache";
import { NextResponse, type NextRequest } from "next/server";
import { checkImage, checkVideoHead } from "@/lib/files";
import { HERO_MEDIA_BUCKET, HERO_UPLOAD_LIMITS, heroMediaPaths } from "@/lib/hero-media";
import { isSameOrigin } from "@/lib/origin";
import { allow } from "@/lib/rate-limit";
import { SITE_TAG } from "@/lib/site-settings";
import { createAdminClient } from "@/lib/supabase/admin";
import { getStaffUser } from "@/lib/supabase/server";

export const runtime = "nodejs";

function reply(status: number, error?: string) {
  return NextResponse.json(error ? { error } : { ok: true }, { status, headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: NextRequest) {
  if (!isSameOrigin(request.headers, request.nextUrl.protocol)) return reply(403, "Origen no permitido.");
  const { supabase, user } = await getStaffUser();
  if (!user) return reply(401, "Ingresá para cambiar el video.");
  const { data: roles } = await supabase.from("staff_roles").select("role");
  if (!roles?.some(({ role }) => role === "admin")) return reply(403, "No tenés permiso para cambiar el video.");
  if (!(await allow("hero-video:" + user.id, 10, 60_000))) return reply(429, "Esperá un minuto antes de intentar otra subida.");
  if (Number(request.headers.get("content-length")) > HERO_UPLOAD_LIMITS.video + HERO_UPLOAD_LIMITS.poster + 32_768) {
    return reply(413, "El video debe pesar como máximo 4 MB.");
  }

  const form = await request.formData().catch(() => null);
  const video = form?.get("video");
  const poster = form?.get("poster");
  if (!(video instanceof File) || !(poster instanceof File)) return reply(400, "Elegí un video con un fotograma válido.");
  if (video.size > HERO_UPLOAD_LIMITS.video || poster.size > HERO_UPLOAD_LIMITS.poster) {
    return reply(413, "El video debe pesar como máximo 4 MB y su fotograma, 256 kB.");
  }
  const videoHead = new Uint8Array(await video.slice(0, 32).arrayBuffer());
  const image = checkImage(new Uint8Array(await poster.arrayBuffer()));
  if (checkVideoHead(videoHead)?.mime !== "video/mp4" || !image.ok || image.kind.mime !== "image/jpeg") {
    return reply(415, "Subí un video MP4 con un fotograma JPG.");
  }

  const id = randomUUID();
  const paths = heroMediaPaths(id);
  const bucket = createAdminClient().storage.from(HERO_MEDIA_BUCKET);
  const uploaded = await bucket.upload(paths.video, video, { contentType: "video/mp4", cacheControl: "31536000", upsert: false });
  if (uploaded.error) return reply(502, "No pudimos guardar el video. Probá de nuevo.");

  const frame = await bucket.upload(paths.poster, poster, { contentType: "image/jpeg", cacheControl: "31536000", upsert: false });
  if (frame.error) {
    await bucket.remove([paths.video]);
    return reply(502, "No pudimos guardar el fotograma. Probá de nuevo.");
  }
  const applied = await supabase.rpc("admin_set_hero_video", { p_id: id });
  if (applied.error) {
    // Ante una respuesta ambigua de red, no borrar archivos que la base podría haber publicado.
    if (applied.error.code) await bucket.remove([paths.video, paths.poster]);
    return reply(applied.error.code === "42501" ? 403 : 500, "No pudimos confirmar el cambio. Recargá el panel antes de volver a intentar.");
  }

  revalidateTag(SITE_TAG, { expire: 0 });
  if (applied.data && applied.data !== id) {
    const previous = heroMediaPaths(applied.data);
    await bucket.remove([previous.video, previous.poster]);
  }
  return reply(201);
}
