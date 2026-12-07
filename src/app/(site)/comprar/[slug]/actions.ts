"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { loginUrl } from "@/lib/auth";
import { MAX_PER_ORDER, messageFor } from "@/lib/orders";
import { allow } from "@/lib/rate-limit";
import { getUser } from "@/lib/supabase/server";

const input = z.object({
  eventId: z.uuid(),
  batchId: z.uuid(),
  quantity: z.number().int().min(1).max(MAX_PER_ORDER),
  key: z.string().min(8).max(80),
});

/**
 * Reserva atómica en Postgres (sin sobreventa, precio congelado, idempotente por clave).
 * Todo se valida de nuevo en el servidor: el cliente solo propone cantidad y clave.
 */
export async function reserveAction(raw: unknown): Promise<{ error: string }> {
  const parsed = input.safeParse(raw);
  if (!parsed.success) return { error: messageFor("items_invalidos") };
  const { eventId, batchId, quantity, key } = parsed.data;

  const { supabase, user } = await getUser();
  if (!user) redirect(loginUrl("/eventos"));

  if (!(await allow(`reserve:${user.id}`, 20, 60_000))) return { error: "Hiciste muchos intentos seguidos. Esperá un minuto y probá de nuevo." };

  const { data: orderId, error } = await supabase.rpc("reserve_tickets", {
    p_event_id: eventId,
    p_items: [{ batch_id: batchId, quantity }],
    p_idempotency_key: key,
  });
  if (error || !orderId) return { error: messageFor(error?.message) };

  const { data: order } = await supabase.from("orders").select("code").eq("id", orderId).single();
  if (!order) return { error: messageFor(undefined) };
  redirect(`/cuenta/pedidos/${order.code}`); // lanza NEXT_REDIRECT: no vuelve
}
