"use server";

import { updateTag } from "next/cache";
import { GALLERY_TAG } from "@/lib/gallery";
import { messageFor } from "@/lib/orders";
import { getStaffUser } from "@/lib/supabase/server";

export type Result = { ok: true } | { ok: false; error: string };

/** «Actualizar galería»: descarta la lectura guardada de Drive para que la próxima visita vea lo último. Solo administración. */
export async function refreshGalleryAction(): Promise<Result> {
  const { supabase, user } = await getStaffUser();
  if (!user) return { ok: false, error: messageFor("sin_permiso") };
  const { data: roles } = await supabase.from("staff_roles").select("role");
  if (!(roles ?? []).some((r) => r.role === "admin")) return { ok: false, error: messageFor("sin_permiso") };
  updateTag(GALLERY_TAG);
  return { ok: true };
}
