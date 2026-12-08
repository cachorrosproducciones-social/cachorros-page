import { randomUUID } from "node:crypto";
import { revalidateTag } from "next/cache";
import { NextResponse, type NextRequest } from "next/server";
import { CATALOG_TAG } from "@/lib/catalog";
import { checkImage, IMAGE_ERRORS, MAX_IMAGE_BYTES } from "@/lib/files";
import { messageFor } from "@/lib/orders";
import { isSameOrigin } from "@/lib/origin";
import { allow } from "@/lib/rate-limit";
import { slideAltOrDefault } from "@/lib/media-alt";
import { mediaUrl, SITE_TAG } from "@/lib/site-settings";
import { createAdminClient } from "@/lib/supabase/admin";
import { getStaffUser } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const json = (body: Record<string, unknown>, status: number) => NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * REEMPLAZA la imagen de la portada («hero») o la foto de un evento («event:<id>»). Solo administración. No hay biblioteca:
 * la imagen nueva toma el lugar de la actual y la anterior (si era una subida) se borra del bucket.
 * Defensas, en orden: origen → sesión → rol admin → frecuencia → tamaño → CONTENIDO real (firma y fin de archivo; nunca el nombre ni el
 * tipo declarado) → nombre generado → bucket (clave de servicio) → registro (sesión del admin: la base vuelve a comprobar el rol y audita)
 * → se apunta la portada/evento a la nueva. Si algo falla antes de apuntar, se borra lo subido: no quedan archivos huérfanos.
 */
export async function POST(request: NextRequest) {
  if (!isSameOrigin(request.headers, request.nextUrl.protocol)) return json({ error: "Origen no permitido." }, 403);
  const { supabase, user } = await getStaffUser();
  if (!user) return json({ error: "Ingresá para subir imágenes." }, 401);
  const { data: roles } = await supabase.from("staff_roles").select("role");
  if (!(roles ?? []).some((r) => r.role === "admin")) return json({ error: messageFor("sin_permiso") }, 403);
  if (!(await allow(`img:${user.id}`, 20, 60_000))) return json({ error: "Subiste muchas imágenes seguidas. Esperá un minuto y probá de nuevo." }, 429);
  if (Number(request.headers.get("content-length") ?? 0) > MAX_IMAGE_BYTES + 64 * 1024) return json({ error: IMAGE_ERRORS.demasiado_grande }, 413);

  let file: FormDataEntryValue | null = null, alt = "", target = "";
  try {
    const form = await request.formData();
    file = form.get("file"); alt = String(form.get("alt") ?? "").trim(); target = String(form.get("target") ?? "");
  } catch { return json({ error: "No pudimos leer la imagen. Probá de nuevo." }, 400); }
  const eventId = /^event:/.test(target) ? target.slice(6) : null;
  const slide = /^slide:[1-3]$/.test(target) ? Number(target.slice(6)) : null; // imagen del carrusel de la portada (posición 1 a 3)
  if (target !== "hero" && !slide && !(eventId && UUID.test(eventId))) return json({ error: "No sabemos qué imagen reemplazar." }, 400);
  if (!(file instanceof File)) return json({ error: "Elegí una imagen." }, 400);
  // La foto de un evento no lleva descripción propia: se usa el título del evento como texto alternativo.
  if (eventId) {
    const { data: ev } = await supabase.from("events").select("title").eq("id", eventId).maybeSingle();
    if (!ev) return json({ error: "No encontramos ese evento." }, 404);
    alt = ev.title.trim().slice(0, 160);
  }
  // Las fotos de la portada (carrusel) tienen descripción opcional: vacía se usa la genérica.
  if (slide) alt = slideAltOrDefault(alt);
  if (alt.length < 3 || alt.length > 160) return json({ error: "Escribí una descripción de la imagen (entre 3 y 160 caracteres): la leen los lectores de pantalla." }, 400);

  const bytes = new Uint8Array(await file.arrayBuffer());
  const check = checkImage(bytes);
  if (!check.ok) return json({ error: IMAGE_ERRORS[check.reason] }, check.reason === "demasiado_grande" ? 413 : 415);

  // La imagen actual (para borrarla al reemplazarla)
  let oldPath: string | null = null;
  if (eventId) {
    const { data: ev } = await supabase.from("events").select("cover_path").eq("id", eventId).maybeSingle();
    if (!ev) return json({ error: "No encontramos ese evento." }, 404);
    oldPath = ev.cover_path;
  } else if (!slide) {
    oldPath = (await supabase.from("site_settings").select("hero_image").maybeSingle()).data?.hero_image ?? null;
  } // del carrusel, la anterior la devuelve la base al colocar la nueva

  const admin = createAdminClient();
  const path = `uploads/${randomUUID()}.${check.kind.ext}`;
  const up = await admin.storage.from("site-media").upload(path, bytes, { contentType: check.kind.mime, cacheControl: "31536000", upsert: false });
  if (up.error) return json({ error: "No pudimos guardar la imagen. Probá de nuevo." }, 502);

  const undo = async (mediaId?: string | null) => {
    if (mediaId) await supabase.rpc("admin_delete_media", { p_id: mediaId });
    await admin.storage.from("site-media").remove([path]);
  };

  const reg = await supabase.rpc("admin_register_media", { p_path: path, p_alt: alt, p_mime_type: check.kind.mime, p_size_bytes: bytes.length });
  if (reg.error || !reg.data) { await undo(); return json({ error: reg.error?.code === "42501" ? messageFor("sin_permiso") : "No pudimos registrar la imagen. Probá de nuevo." }, reg.error?.code === "42501" ? 403 : 500); }

  // Apuntar la portada o el evento a la imagen nueva
  let applied = false;
  if (eventId) {
    const r = await supabase.from("events").update({ cover_path: path, cover_alt: alt }).eq("id", eventId).select("id").maybeSingle();
    applied = !r.error && !!r.data;
  } else if (slide) {
    const r = await supabase.rpc("admin_set_hero_slide", { p_position: slide, p_path: path, p_alt: alt });
    applied = !r.error;
    oldPath = r.data ?? null;
  } else {
    applied = !(await supabase.rpc("update_site_settings", { p_patch: { hero_image: path, hero_alt: alt } })).error;
  }
  if (!applied) { await undo(reg.data); return json({ error: "No pudimos aplicar la imagen. Probá de nuevo." }, 500); }

  revalidateTag(SITE_TAG, { expire: 0 });
  if (eventId) revalidateTag(CATALOG_TAG, { expire: 0 });

  // La anterior ya no se usa: se borra (si era una de las incluidas en el sitio, «/media/…», no hay nada que borrar). Si falla, no se pierde nada.
  if (oldPath && !oldPath.startsWith("/")) {
    try {
      const { data: row } = await supabase.from("site_media").select("id").eq("path", oldPath).maybeSingle();
      if (row) { const { data: removed } = await supabase.rpc("admin_delete_media", { p_id: row.id }); if (removed) await admin.storage.from("site-media").remove([removed]); }
    } catch { /* queda como archivo sin uso; no afecta a quien subió */ }
  }
  return json({ ok: true, path, src: mediaUrl(path) }, 201);
}
