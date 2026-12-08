"use server";

import { updateTag } from "next/cache";
import { z } from "zod";
import { GALLERY_BUCKET, GALLERY_TAG } from "@/lib/gallery";
import { messageFor } from "@/lib/orders";
import { createAdminClient } from "@/lib/supabase/admin";
import { getStaffUser } from "@/lib/supabase/server";

export type Result = { ok: true } | { ok: false; error: string };

const id = z.string().uuid();
const failure = (error: { code?: string; message?: string } | null): Result =>
  ({ ok: false, error: error?.code === "42501" ? messageFor("sin_permiso") : messageFor(error?.message) });

/** Corrige la descripción (opcional) y la edición asociada (opcional) de una pieza. */
export async function saveGalleryItemAction(itemId: string, alt: string, eventId: string | null): Promise<Result> {
  const p = z.object({
    itemId: id,
    alt: z.string().trim().max(160, "La descripción admite hasta 160 caracteres.").refine((v) => v === "" || v.length >= 3, "La descripción tiene que tener al menos 3 caracteres (o quedar vacía)."),
    eventId: id.nullable(),
  }).safeParse({ itemId, alt, eventId: eventId || null });
  if (!p.success) return { ok: false, error: p.error.issues[0]?.message ?? messageFor("datos_invalidos") };
  const { supabase, user } = await getStaffUser();
  if (!user) return { ok: false, error: messageFor("sin_permiso") };
  // La base acepta nulos en estos parámetros (descripción vacía y sin edición); los tipos generados no lo reflejan.
  const { error } = await supabase.rpc("admin_update_gallery_item", { p_id: p.data.itemId, p_alt: p.data.alt, p_event: p.data.eventId as string });
  if (error) return failure(error);
  updateTag(GALLERY_TAG);
  return { ok: true };
}

/** Mueve una pieza un lugar antes (-1) o después (+1). */
export async function moveGalleryItemAction(itemId: string, delta: -1 | 1): Promise<Result> {
  const p = z.object({ itemId: id, delta: z.union([z.literal(-1), z.literal(1)]) }).safeParse({ itemId, delta });
  if (!p.success) return { ok: false, error: messageFor("datos_invalidos") };
  const { supabase, user } = await getStaffUser();
  if (!user) return { ok: false, error: messageFor("sin_permiso") };
  const { error } = await supabase.rpc("admin_move_gallery_item", { p_id: p.data.itemId, p_delta: p.data.delta });
  if (error) return failure(error);
  updateTag(GALLERY_TAG);
  return { ok: true };
}

/** Quita una pieza de la galería y borra sus archivos (si el borrado del archivo falla, queda sin uso y no se ve en el sitio). */
export async function removeGalleryItemAction(itemId: string): Promise<Result> {
  const p = id.safeParse(itemId);
  if (!p.success) return { ok: false, error: messageFor("datos_invalidos") };
  const { supabase, user } = await getStaffUser();
  if (!user) return { ok: false, error: messageFor("sin_permiso") };
  const { data: paths, error } = await supabase.rpc("admin_remove_gallery_item", { p_id: p.data });
  if (error) return failure(error);
  updateTag(GALLERY_TAG);
  if (paths?.length) {
    try { await createAdminClient().storage.from(GALLERY_BUCKET).remove(paths); } catch { /* sin efecto visible */ }
  }
  return { ok: true };
}
