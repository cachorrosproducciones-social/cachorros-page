import "server-only";
import { notFound, redirect } from "next/navigation";
import { getStaffUser } from "./supabase/server";
import { readDoorStation } from "./door-station-auth";
import { doorEvents, pickDoorEvent, type DoorEvent } from "./door";

type Db = Awaited<ReturnType<typeof getStaffUser>>["supabase"];
type Picked = NonNullable<Awaited<ReturnType<typeof pickDoorEvent>>>;

export type DoorAccess =
  | { kind: "anon" }
  | { kind: "station"; supabase: null; isAdmin: false; events: DoorEvent[]; picked: Picked }
  | { kind: "user"; supabase: Db; isAdmin: boolean; events: DoorEvent[]; picked: Picked | null };

/**
 * Quién está en la puerta y qué evento mira. Lo usan las tres pantallas de /puerta (inicio, escáner y lista):
 * - sin sesión → «anon» (cada pantalla muestra el ingreso);
 * - acceso con clave de estación (un solo evento) → «station»: solo escanea;
 * - cuenta del personal con rol Puerta o Administración → «user». Cualquier otro rol (pagos) recibe 404.
 * Con `adminHome` la administración va a su sección del panel en vez de entrar acá.
 */
export async function resolveDoor(code: string | undefined, opts: { adminHome?: string } = {}): Promise<DoorAccess> {
  const { supabase, user } = await getStaffUser();
  if (!user) {
    const station = await readDoorStation();
    if (!station) return { kind: "anon" };
    if (code && code !== station.event.code) notFound();
    return { kind: "station", supabase: null, isAdmin: false, events: [station.event], picked: station };
  }
  const { data: roles, error } = await supabase.from("staff_roles").select("role, event_id");
  if (error) throw new Error(`No se pudieron leer los roles: ${error.message}`);
  const mine = roles ?? [];
  const isAdmin = mine.some((r) => r.role === "admin");
  if (isAdmin && opts.adminHome) redirect(code ? `${opts.adminHome}?evento=${code}` : opts.adminHome);
  if (!isAdmin && !mine.some((r) => r.role === "door")) notFound();
  const events = await doorEvents(supabase, mine);
  return { kind: "user", supabase, isAdmin, events, picked: await pickDoorEvent(supabase, events, code) };
}
