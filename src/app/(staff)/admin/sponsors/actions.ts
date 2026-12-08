"use server";

import { updateTag } from "next/cache";
import { z } from "zod";
import { messageFor } from "@/lib/orders";
import { SITE_TAG } from "@/lib/site-settings";
import { createAdminClient } from "@/lib/supabase/admin";
import { getStaffUser } from "@/lib/supabase/server";

/**
 * Orden y baja de sponsors (el alta y la edición, que llevan imagen, van por /api/admin/sponsor). Se escribe con la SESIÓN
 * de quien administra: la base comprueba el rol admin dentro de cada función y deja el cambio auditado.
 */
export type Result = { ok: true } | { ok: false; error: string };

const id = z.uuid();

function failure(error: { code?: string; message?: string }): Result {
  if (error.code === "42501") return { ok: false, error: messageFor("sin_permiso") };
  if (/datos_invalidos/.test(error.message ?? "")) return { ok: false, error: "No encontramos ese sponsor: quizás alguien lo quitó. Recargá la página." };
  return { ok: false, error: messageFor(error.message) };
}

/** Mueve un sponsor un lugar: antes (-1) o después (+1) en la tira. */
export async function moveSponsorAction(sponsorId: string, delta: -1 | 1): Promise<Result> {
  const p = z.object({ id, delta: z.union([z.literal(-1), z.literal(1)]) }).safeParse({ id: sponsorId, delta });
  if (!p.success) return { ok: false, error: messageFor("datos_invalidos") };
  const { supabase, user } = await getStaffUser();
  if (!user) return { ok: false, error: messageFor("sin_permiso") };
  const { error } = await supabase.rpc("admin_move_sponsor", { p_id: p.data.id, p_delta: p.data.delta });
  if (error) return failure(error);
  updateTag(SITE_TAG);
  return { ok: true };
}

/** Quita un sponsor y borra su logo del bucket (registro y archivo). */
export async function removeSponsorAction(sponsorId: string): Promise<Result> {
  const p = id.safeParse(sponsorId);
  if (!p.success) return { ok: false, error: messageFor("datos_invalidos") };
  const { supabase, user } = await getStaffUser();
  if (!user) return { ok: false, error: messageFor("sin_permiso") };
  const { data: old, error } = await supabase.rpc("admin_remove_sponsor", { p_id: p.data });
  if (error) return failure(error);
  updateTag(SITE_TAG);
  if (old && !old.startsWith("/")) {
    try { // ya no se muestra: se borra el registro y el archivo. Si falla, queda sin uso y no afecta al sitio.
      const { data: row } = await supabase.from("site_media").select("id").eq("path", old).maybeSingle();
      if (row) { const { data: removed } = await supabase.rpc("admin_delete_media", { p_id: row.id }); if (removed) await createAdminClient().storage.from("site-media").remove([removed]); }
    } catch { /* sin efecto visible */ }
  }
  return { ok: true };
}
