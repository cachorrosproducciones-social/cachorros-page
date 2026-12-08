import { randomUUID } from "node:crypto";
import { revalidateTag } from "next/cache";
import { NextResponse, type NextRequest } from "next/server";
import { checkImage, IMAGE_ERRORS, MAX_IMAGE_BYTES } from "@/lib/files";
import { messageFor } from "@/lib/orders";
import { isSameOrigin } from "@/lib/origin";
import { allow } from "@/lib/rate-limit";
import { mediaUrl, SITE_TAG } from "@/lib/site-settings";
import { normalizeSponsorName, normalizeSponsorUrl, sponsorAlt } from "@/lib/sponsors-shared";
import { createAdminClient } from "@/lib/supabase/admin";
import { getStaffUser } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const json = (body: Record<string, unknown>, status: number) => NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * ALTA o EDICIÓN de un sponsor (solo administración). Multipart: `id` (vacío = nuevo), `file` (logo, opcional; al editar, solo
 * si se cambia), `removeImage` ("1" quita el logo actual), `name` (opcional), `showName` ("1"/"0") y `url` (opcional, un único
 * enlace http/https). Logo y nombre son opcionales, pero NO los dos vacíos (la base lo vuelve a exigir: «sponsor_vacio»).
 * Mismas defensas que /api/admin/imagen: origen → sesión → rol admin → frecuencia → tamaño → CONTENIDO real de la imagen →
 * nombre generado → bucket → registro y escritura con la SESIÓN del admin (la base vuelve a comprobar el rol y audita).
 * Si algo falla después de subir, se borra lo subido; si se reemplazó el logo, el anterior se borra del bucket.
 */
export async function POST(request: NextRequest) {
  /** El logo anterior ya no se usa: se borra (registro y archivo). Si falla, queda sin uso y no afecta al sitio. */
  const dropOld = async (oldPath: string | null) => {
    if (!oldPath || oldPath.startsWith("/")) return;
    try {
      const { data: row } = await supabase.from("site_media").select("id").eq("path", oldPath).maybeSingle();
      if (row) { const { data: removed } = await supabase.rpc("admin_delete_media", { p_id: row.id }); if (removed) await createAdminClient().storage.from("site-media").remove([removed]); }
    } catch { /* sin efecto visible */ }
  };
  if (!isSameOrigin(request.headers, request.nextUrl.protocol)) return json({ error: "Origen no permitido." }, 403);
  const { supabase, user } = await getStaffUser();
  if (!user) return json({ error: "Ingresá para administrar los sponsors." }, 401);
  const { data: roles } = await supabase.from("staff_roles").select("role");
  if (!(roles ?? []).some((r) => r.role === "admin")) return json({ error: messageFor("sin_permiso") }, 403);
  if (!(await allow(`img:${user.id}`, 20, 60_000))) return json({ error: "Hiciste muchos cambios seguidos. Esperá un minuto y probá de nuevo." }, 429);
  if (Number(request.headers.get("content-length") ?? 0) > MAX_IMAGE_BYTES + 64 * 1024) return json({ error: IMAGE_ERRORS.demasiado_grande }, 413);

  let file: FormDataEntryValue | null = null, id = "", rawName = "", rawUrl = "", showName = true, removeImage = false;
  try {
    const form = await request.formData();
    file = form.get("file"); id = String(form.get("id") ?? "").trim();
    rawName = String(form.get("name") ?? ""); rawUrl = String(form.get("url") ?? ""); showName = String(form.get("showName") ?? "1") !== "0";
    removeImage = String(form.get("removeImage") ?? "0") === "1";
  } catch { return json({ error: "No pudimos leer los datos. Probá de nuevo." }, 400); }
  if (id && !UUID.test(id)) return json({ error: "No encontramos ese sponsor." }, 404);

  const name = normalizeSponsorName(rawName);
  if (!name.ok) return json({ error: name.error }, 400);
  const url = normalizeSponsorUrl(rawUrl);
  if (!url.ok) return json({ error: url.error }, 400);
  const hasFile = file instanceof File && file.size > 0;
  if (!hasFile && !name.name && (!id || removeImage)) return json({ error: messageFor("sponsor_vacio") }, 400);

  // Sin logo nuevo: alta solo con nombre, o edición de los datos (y, si se pidió, quitar el logo actual).
  if (!hasFile) {
    if (!id) {
      const r = await supabase.rpc("admin_add_sponsor", { p_path: "", p_name: name.name ?? "", p_show_name: showName, p_url: url.url ?? "" });
      if (r.error || !r.data) return dbError(r.error);
      revalidateTag(SITE_TAG, { expire: 0 });
      return json({ ok: true, id: r.data }, 201);
    }
    const r = await supabase.rpc("admin_update_sponsor", { p_id: id, p_name: name.name ?? "", p_show_name: showName, p_url: url.url ?? "", p_remove_image: removeImage });
    if (r.error) return dbError(r.error);
    revalidateTag(SITE_TAG, { expire: 0 });
    await dropOld(r.data ?? null);
    return json({ ok: true, id }, 200);
  }

  const bytes = new Uint8Array(await (file as File).arrayBuffer());
  const check = checkImage(bytes);
  if (!check.ok) return json({ error: IMAGE_ERRORS[check.reason] }, check.reason === "demasiado_grande" ? 413 : 415);

  const admin = createAdminClient();
  const path = `uploads/${randomUUID()}.${check.kind.ext}`;
  const up = await admin.storage.from("site-media").upload(path, bytes, { contentType: check.kind.mime, cacheControl: "31536000", upsert: false });
  if (up.error) return json({ error: "No pudimos guardar la imagen. Probá de nuevo." }, 502);

  const undo = async (mediaId?: string | null) => {
    if (mediaId) await supabase.rpc("admin_delete_media", { p_id: mediaId });
    await admin.storage.from("site-media").remove([path]);
  };

  const reg = await supabase.rpc("admin_register_media", { p_path: path, p_alt: sponsorAlt(name.name, url.url).slice(0, 160), p_mime_type: check.kind.mime, p_size_bytes: bytes.length });
  if (reg.error || !reg.data) { await undo(); return reg.error?.code === "42501" ? json({ error: messageFor("sin_permiso") }, 403) : json({ error: "No pudimos registrar la imagen. Probá de nuevo." }, 500); }

  let oldPath: string | null = null, newId = id;
  if (id) {
    const r = await supabase.rpc("admin_update_sponsor", { p_id: id, p_name: name.name ?? "", p_show_name: showName, p_url: url.url ?? "", p_path: path });
    if (r.error) { await undo(reg.data); return dbError(r.error); }
    oldPath = r.data ?? null;
  } else {
    const r = await supabase.rpc("admin_add_sponsor", { p_path: path, p_name: name.name ?? "", p_show_name: showName, p_url: url.url ?? "" });
    if (r.error || !r.data) { await undo(reg.data); return dbError(r.error); }
    newId = r.data;
  }

  revalidateTag(SITE_TAG, { expire: 0 });

  if (oldPath !== path) await dropOld(oldPath);
  return json({ ok: true, id: newId, path, src: mediaUrl(path) }, id ? 200 : 201);
}

function dbError(error: { code?: string; message?: string } | null) {
  if (error?.code === "42501") return json({ error: messageFor("sin_permiso") }, 403);
  // La base usa «datos_invalidos» cuando el id ya no existe (otra persona lo quitó).
  if (/datos_invalidos/.test(error?.message ?? "")) return json({ error: "No encontramos ese sponsor: quizás alguien lo quitó. Recargá la página." }, 404);
  if (error?.code === "23514" || error?.code === "23502") return json({ error: "Revisá los datos: el nombre o el enlace no tienen un formato permitido." }, 400);
  return json({ error: messageFor(error?.message) }, /sponsors_lleno/.test(error?.message ?? "") ? 409 : 500);
}
