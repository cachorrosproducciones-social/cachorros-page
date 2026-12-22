import "server-only";
import { notFound, redirect } from "next/navigation";
import type { Database } from "./database.types";
import { createClient, getStaffUser, getUser } from "./supabase/server";

/** Solo rutas internas relativas: evita redirecciones abiertas (`//evil.com`, `https://…`, `\\evil`). */
export function safeNext(next: string | null | undefined, fallback = "/cuenta"): string {
  if (!next) return fallback;
  if (!next.startsWith("/") || next.startsWith("//") || next.includes("\\") || /[\u0000-\u001f]/.test(next)) return fallback;
  return next;
}

export const loginUrl = (next: string) => `/ingresar?next=${encodeURIComponent(next)}`;
/** El personal entra por su propia puerta, aparte de la de los compradores. */
export const staffLoginUrl = (next: string) => `/admin/ingresar?next=${encodeURIComponent(next)}`;

/** Exige sesión validada contra Auth. Si no hay, redirige a ingresar y vuelve a `nextPath`. */
export async function requireUser(nextPath: string) {
  const { supabase, user } = await getUser();
  if (!user) redirect(loginUrl(nextPath));
  return { supabase, user };
}

/** Compra: correo verificado + aceptación vigente de privacidad y condiciones (REQ-02). */
export async function requireBuyer(nextPath: string) {
  const { supabase, user } = await requireUser(nextPath);
  if (!user.email_confirmed_at) redirect(`/ingresar?next=${encodeURIComponent(nextPath)}&aviso=sin-verificar`);
  const { data: accepted } = await supabase.rpc("has_current_acceptance");
  if (!accepted) redirect(`/cuenta/aceptar?next=${encodeURIComponent(nextPath)}`);
  return { supabase, user };
}

type StaffRole = Database["public"]["Enums"]["staff_role"];

/**
 * Personal con alguno de los roles dados. Los roles se leen con la sesión de la persona (RLS: solo ve los suyos).
 * `eventId` restringe a quien tenga alcance global (event_id nulo) o sobre ese evento.
 * Sin sesión → ingreso del personal (/admin/ingresar); con sesión pero sin permiso → 404 (no se revela que la superficie existe).
 */
export async function requireStaff(nextPath: string, roles: StaffRole[], eventId?: string) {
  // La validación de la sesión (Auth) y la lectura de roles (base, con RLS) van EN PARALELO: son dos viajes independientes y antes se
  // hacían uno tras otro. Cliente aparte para los roles: el cliente de Auth toma un cerrojo mientras valida y serializaría la consulta.
  // La decisión sigue siendo la misma: sin usuario validado se redirige, ignorando lo que haya devuelto la lectura de roles.
  const [{ supabase, user }, { data, error }] = await Promise.all([
    getStaffUser(),
    createClient("staff").then((c) => c.from("staff_roles").select("role, event_id")),
  ]);
  if (!user) redirect(staffLoginUrl(nextPath));
  if (error) throw new Error(`No se pudieron leer los roles: ${error.message}`);
  const allowed = (data ?? []).some((r) => roles.includes(r.role) && (r.event_id === null || eventId === undefined || r.event_id === eventId));
  // Quien solo tiene la puerta no tiene panel: su lugar de trabajo es /puerta.
  if (!allowed && nextPath.startsWith("/admin") && data?.length && data.every((r) => r.role === "door")) redirect("/puerta");
  if (!allowed) notFound();
  return { supabase, user, roles: (data ?? []).map((r) => r.role) };
}
