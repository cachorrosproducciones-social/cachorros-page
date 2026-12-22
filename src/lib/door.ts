import "server-only";
import { notFound } from "next/navigation";
import type { getStaffUser } from "./supabase/server";

type Db = Awaited<ReturnType<typeof getStaffUser>>["supabase"];
type RoleRow = { role: string; event_id: string | null };

/** Un evento sigue «activo» para la puerta hasta 48 horas después de su hora de inicio (la gente entra de madrugada o al día siguiente). Debe coincidir con la base. */
const GRACE_MS = 48 * 3600_000;
const MAX = 30;

export interface DoorEvent { id: string; code: string; title: string; starts_at: string }

/**
 * Eventos que la puerta puede escanear: publicados, que todavía no terminaron por fecha (del más cercano al más lejano) y, si quien
 * entra tiene la puerta asignada a eventos puntuales, solo esos. La base vuelve a comprobar el alcance en cada lectura (validate_ticket).
 */
export async function doorEvents(supabase: Db, roles: RoleRow[]): Promise<DoorEvent[]> {
  const global = roles.some((r) => r.role === "admin" || (r.role === "door" && r.event_id === null));
  const scoped = roles.filter((r) => r.role === "door" && r.event_id).map((r) => r.event_id!);
  if (!global && scoped.length === 0) return [];
  let q = supabase.from("events").select("id, code, title, starts_at")
    .eq("status", "published").gte("starts_at", new Date(Date.now() - GRACE_MS).toISOString())
    .order("starts_at", { ascending: true }).limit(MAX);
  if (!global) q = q.in("id", scoped);
  const { data, error } = await q;
  if (error) throw new Error(`No se pudieron leer los eventos: ${error.message}`);
  return data ?? [];
}

/**
 * El evento elegido (`?evento=cs0001`) o, si no se eligió, el más cercano. Un código que no corresponde a un evento activo de
 * quien escanea responde 404 (no revela si existe). Devuelve también los contadores iniciales de la puerta.
 */
export async function pickDoorEvent(supabase: Db, events: DoorEvent[], code: string | undefined) {
  const wanted = code?.toLowerCase();
  const event = wanted ? events.find((e) => e.code === wanted) : events[0];
  if (wanted && !event) notFound();
  if (!event) return null;
  const { data } = await supabase.rpc("door_stats", { p_event_id: event.id });
  return { event, entered: data?.[0]?.entered_n ?? 0, active: data?.[0]?.total_n ?? 0 };
}

const CODE = /^cs[0-9]{4,}$/i;
/** Código de evento de la dirección (`?evento=cs0001`) o undefined; uno mal formado responde 404. */
export function doorCodeParam(raw: string | undefined): string | undefined {
  if (!raw) return undefined;
  if (!CODE.test(raw)) notFound();
  return raw.toLowerCase();
}

export interface Attendee {
  seq: number; total: number; holder_name: string; order_code: string; type_name: string;
  ticket_status: string; entered_at: string | null;
}

export type AttendeeState = "faltan" | "ingresaron";
export const ATTENDEES_PER_PAGE = 15;

/**
 * Página de la lista de entradas del evento: nombre de quien compró, «entrada N de M», tipo, código del pedido y si ya ingresó.
 * Nunca trae correo ni celular, ni el código del QR. La base comprueba el alcance de la puerta en cada lectura.
 */
export async function doorAttendees(supabase: Db, eventId: string, opts: { q?: string; state?: AttendeeState; page: number }) {
  const { data, error } = await supabase.rpc("door_attendees", {
    p_event_id: eventId, p_search: opts.q || undefined, p_state: opts.state, p_limit: ATTENDEES_PER_PAGE, p_offset: (opts.page - 1) * ATTENDEES_PER_PAGE,
  });
  if (error) throw new Error(`No se pudo leer la lista de entradas: ${error.message}`);
  const rows = (data ?? []) as (Attendee & { total_count: number })[];
  return { rows, total: Number(rows[0]?.total_count ?? 0) };
}
