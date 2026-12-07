"use server";

import { z } from "zod";
import { messageFor } from "@/lib/orders";
import { getStaffUser } from "@/lib/supabase/server";

/** Roles de personal. La base comprueba que quien llama sea admin, protege al último admin y audita cada cambio. */
export type Result = { ok: true } | { ok: false; error: string };

const input = z.object({
  userId: z.uuid(),
  role: z.enum(["admin", "payments", "door"]),
  eventId: z.uuid().nullable(),
  grant: z.boolean(),
});

export async function setRoleAction(raw: unknown): Promise<Result> {
  const p = input.safeParse(raw);
  if (!p.success) return { ok: false, error: messageFor("datos_invalidos") };
  const { supabase, user } = await getStaffUser();
  if (!user) return { ok: false, error: messageFor("sin_permiso") };
  const { error } = await supabase.rpc("admin_set_staff_role", { p_user: p.data.userId, p_role: p.data.role, p_event: p.data.eventId as unknown as string /* null = todos los eventos: la base lo admite */, p_grant: p.data.grant });
  if (error) return { ok: false, error: messageFor(error.code === "42501" ? "sin_permiso" : error.message) };
  return { ok: true };
}
