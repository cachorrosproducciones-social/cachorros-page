"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { messageFor } from "@/lib/orders";
import { getUser } from "@/lib/supabase/server";

/** El titular cancela su reserva mientras no haya comprobante: se libera el cupo (la base verifica que sea suyo y el estado). */
export async function cancelOrderAction(raw: unknown): Promise<{ error: string }> {
  const parsed = z.object({ orderId: z.uuid(), code: z.string().regex(/^[A-Z0-9]{8}$/) }).safeParse(raw);
  if (!parsed.success) return { error: messageFor("pedido_inexistente") };
  const { supabase, user } = await getUser();
  if (!user) redirect("/ingresar");
  const { error } = await supabase.rpc("cancel_my_order", { p_order_id: parsed.data.orderId });
  if (error) return { error: messageFor(error.message) };
  redirect(`/cuenta/pedidos/${parsed.data.code}`);
}
