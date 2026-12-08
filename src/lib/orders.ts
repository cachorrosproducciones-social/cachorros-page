import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "./database.types";
import { createPublicClient } from "./supabase/server";

type Db = SupabaseClient<Database>;
export type OrderStatus = Database["public"]["Enums"]["order_status"];

export const MAX_PER_ORDER = 6;

/** Una reserva sin comprobante cuyo plazo pasó se trata como vencida aunque el barrido todavía no la haya marcado. */
export function effectiveStatus(o: { status: OrderStatus; expires_at: string }, now = Date.now()): OrderStatus {
  return o.status === "reservado" && new Date(o.expires_at).getTime() <= now ? "vencido" : o.status;
}

export interface Offer {
  eventId: string;
  eventSlug: string;
  batchId: string;
  batchName: string;
  typeName: string;
  priceCents: number;
  available: number;
  maxQty: number;
}

/** Primera tanda con venta abierta y cupo. El precio y el cupo definitivos los fija el servidor al reservar. */
export async function getOffer(slug: string): Promise<Offer | null> {
  const db = createPublicClient();
  const { data: ev } = await db.from("events").select("id, slug, status, sales_paused, ticket_types(id, name, position, ticket_batches(id, name, price_cents, sales_start, sales_end))").eq("slug", slug).maybeSingle();
  if (!ev || ev.status !== "published" || ev.sales_paused) return null;
  const now = Date.now();
  const types = [...(ev.ticket_types ?? [])].sort((a, b) => a.position - b.position);
  for (const t of types) {
    for (const b of t.ticket_batches ?? []) {
      if ((b.sales_start && new Date(b.sales_start).getTime() > now) || (b.sales_end && new Date(b.sales_end).getTime() <= now)) continue;
      const { data: available } = await db.rpc("batch_available", { p_batch: b.id });
      if ((available ?? 0) > 0) return { eventId: ev.id, eventSlug: ev.slug, batchId: b.id, batchName: b.name, typeName: t.name, priceCents: b.price_cents, available: available!, maxQty: Math.min(MAX_PER_ORDER, available!) };
    }
  }
  return null;
}

export async function getOrderByCode(db: Db, code: string) {
  const { data, error } = await db
    .from("orders")
    .select("id, code, status, total_cents, expires_at, late, created_at, events(title, slug, starts_at), order_items(quantity, unit_price_cents), payment_proofs(created_at, mime_type), reconciliations(decision, reason, decided_at)")
    .eq("code", code.toUpperCase())
    .maybeSingle();
  if (error) throw new Error(`No se pudo leer el pedido: ${error.message}`);
  return data;
}

export async function listMyOrders(db: Db) {
  const { data, error } = await db.from("orders").select("code, status, total_cents, expires_at, created_at, events(title)").order("created_at", { ascending: false }).limit(20);
  if (error) throw new Error(`No se pudieron leer los pedidos: ${error.message}`);
  return data ?? [];
}

/** Datos para transferir. Salen del entorno del servidor (nunca del bundle del navegador). Los reales los confirma el propietario. */
export function paymentDetails() {
  return { holder: process.env.PAYMENT_HOLDER ?? "Titular de ejemplo", alias: process.env.PAYMENT_ALIAS ?? "cachorros.demo", isExample: !process.env.PAYMENT_ALIAS || process.env.PAYMENT_ALIAS === "cachorros.demo" };
}

const MESSAGES: Record<string, string> = {
  sin_cupo: "Se agotaron las entradas mientras elegías. Probá con menos cantidad.",
  venta_no_disponible: "La venta de esta fecha no está disponible en este momento.",
  tanda_no_disponible: "Esa tanda ya no está a la venta.",
  cuenta_no_verificada: "Confirmá tu correo para poder comprar.",
  sin_aceptacion: "Aceptá las condiciones vigentes para poder comprar.",
  items_invalidos: `Podés reservar entre 1 y ${MAX_PER_ORDER} entradas por pedido.`,
  clave_invalida: "No pudimos procesar el envío. Recargá la página e intentá de nuevo.",
  pedido_inexistente: "No encontramos ese pedido.",
  estado_invalido: "Ese pedido ya no admite esta acción.",
  importe_distinto: "El monto no coincide exacto con el pedido. Un importe distinto no se confirma: observalo o rechazalo.",
  movimiento_incompleto: "Cargá el ID del movimiento (4 caracteres o más), el monto y la fecha asentada.",
  movimiento_ya_usado: "Ese movimiento ya acreditó otro pedido. Un movimiento acredita como máximo un pedido.",
  sin_permiso: "No tenés permiso para esta acción.",
  decision_invalida: "Elegí una decisión válida.",
  cupo_menor_a_reservas: "El cupo no puede ser menor a las entradas que ya están reservadas o vendidas.",
  slug_repetido: "Ya existe un evento con ese enlace. Elegí otro.",
  sin_tandas: "Agregá al menos una tanda con cupo antes de publicar.",
  evento_con_ventas: "Este evento ya tiene pedidos o entradas: no se puede borrar. Pausá la venta para que no se sigan vendiendo.",
  tanda_con_pedidos: "Esa tanda ya tiene pedidos: no se puede borrar. Bajá su cupo a lo reservado o cerrá la venta.",
  datos_invalidos: "Revisá los datos: hay campos incompletos o con formato inválido.",
  medio_en_uso: "Esa imagen se está usando (portada, evento o sponsor). Cambiala primero y después la podés borrar.",
  sponsors_lleno: "Llegaste al máximo de 40 sponsors. Quitá uno antes de agregar otro.",
  sponsor_vacio: "Cada sponsor necesita un logo o un nombre: no pueden quedar los dos vacíos.",
  portada_sin_imagen: "La portada necesita al menos una imagen: subí otra antes de quitar esta.",
  no_te_quites_admin: "No podés quitarte tu propio rol de administrador: pedíselo a otra persona con ese rol.",
  ultimo_admin: "Tiene que quedar al menos una persona con rol de administrador.",
  usuario_inexistente: "Esa cuenta no existe o todavía no confirmó su correo.",
};

/** Traduce el mensaje de una excepción de la base (los códigos estables de las funciones) a texto para la persona. */
export function messageFor(raw: string | undefined): string {
  const key = Object.keys(MESSAGES).find((k) => raw?.includes(k));
  return key ? MESSAGES[key]! : "No pudimos completar la operación. Probá de nuevo en un momento.";
}
