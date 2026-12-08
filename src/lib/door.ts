import "server-only";
import { notFound } from "next/navigation";
import type { getStaffUser } from "./supabase/server";

type Db = Awaited<ReturnType<typeof getStaffUser>>["supabase"];
type RoleRow = { role: string; event_id: string | null };

/** Un evento sigue «activo» para la puerta hasta 12 horas después de su hora de inicio (las noches terminan pasada la medianoche). */
const GRACE_MS = 12 * 3600_000;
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
