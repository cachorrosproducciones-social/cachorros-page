import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { DoorStation } from "@/components/door-station";
import { StaffLoginScreen } from "@/components/staff-login-screen";
import { StaffTopbar } from "@/components/staff-topbar";
import { doorEvents, pickDoorEvent } from "@/lib/door";
import { readDoorStation } from "@/lib/door-station-auth";
import { getStaffUser } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Puerta" };
export const dynamic = "force-dynamic";

const CODE = /^cs[0-9]{4,}$/i;

/**
 * Puerta (/puerta): el lugar de trabajo del rol «Puerta». Sin sesión muestra el ingreso del personal; con sesión, según el rol:
 * - Puerta: elige uno de sus eventos activos y escanea. Nada más.
 * - Administración: va al panel completo, a su sección «Puerta» (/admin/puerta), con el mismo escáner.
 * - Cualquier otro rol (pagos): 404, como el resto de las superficies del personal a las que no tiene acceso.
 */
export default async function DoorHome({ searchParams }: { searchParams: Promise<{ evento?: string }> }) {
  const raw = (await searchParams).evento;
  const code = raw && CODE.test(raw) ? raw.toLowerCase() : undefined;
  if (raw && !code) notFound();
  const { supabase, user } = await getStaffUser();
  if (!user) {
    const station = await readDoorStation();
    if (station) {
      if (code && code !== station.event.code) notFound();
      return (
        <>
          <StaffTopbar station />
          <DoorStation base="/puerta" events={[station.event]} picked={station} />
        </>
      );
    }
    return <StaffLoginScreen door next={code ? `/puerta?evento=${code}` : "/puerta"} tag="Puerta" claim="Que empiece la noche" detail="Elegí el evento y escaneá los QR de las entradas. Solo para el equipo de Cachorros." cta="Ingresar a la puerta" />;
  }
  const { data: roles, error } = await supabase.from("staff_roles").select("role, event_id");
  if (error) throw new Error(`No se pudieron leer los roles: ${error.message}`);
  const mine = roles ?? [];
  if (mine.some((r) => r.role === "admin")) redirect(code ? `/admin/puerta?evento=${code}` : "/admin/puerta");
  if (!mine.some((r) => r.role === "door")) notFound();

  const events = await doorEvents(supabase, mine);
  const picked = await pickDoorEvent(supabase, events, code);
  return (
    <>
      <StaffTopbar logoutTo="/puerta" />
      <DoorStation base="/puerta" events={events} picked={picked} />
    </>
  );
}
