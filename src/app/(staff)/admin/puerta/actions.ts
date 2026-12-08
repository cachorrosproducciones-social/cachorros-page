"use server";

import { z } from "zod";
import { hashDoorPassword } from "@/lib/door-station-auth";
import { getStaffUser } from "@/lib/supabase/server";

const input = z.discriminatedUnion("operation", [
  z.object({ operation: z.literal("disable") }),
  z.object({ operation: z.literal("configure"), eventId: z.uuid(), password: z.string().min(12).max(128) }),
]);

export async function configureDoorAction(raw: unknown): Promise<{ ok: true } | { ok: false; error: string }> {
  const parsed = input.safeParse(raw);
  if (!parsed.success) return { ok: false, error: "Elegí un evento y una clave de 12 a 128 caracteres." };
  const { supabase, user } = await getStaffUser();
  if (!user) return { ok: false, error: "Necesitás iniciar sesión en Administración." };
  const { data: roles } = await supabase.from("staff_roles").select("role").eq("role", "admin");
  if (!roles?.length) return { ok: false, error: "Solo Administración puede configurar la cuenta de Puerta." };

  const value = parsed.data;
  const { error } = await supabase.rpc("configure_door_station", value.operation === "disable" ? {} : {
    p_event_id: value.eventId,
    p_password_hash: await hashDoorPassword(value.password),
  });
  if (error) {
    console.error("Error al guardar acceso de Puerta", error.code);
    return { ok: false, error: "No se pudo guardar el acceso. Revisá que el evento siga publicado y activo." };
  }
  return { ok: true };
}
