import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DoorAccessForm } from "@/components/door-access-form";
import { DoorHome } from "@/components/door-home";
import { Panel, StaffPage } from "@/components/staff-page";
import { requireStaff } from "@/lib/auth";
import { doorEvents, pickDoorEvent } from "@/lib/door";

export const metadata: Metadata = { title: "Panel · Puerta" };
export const dynamic = "force-dynamic";

const CODE = /^cs[0-9]{4,}$/i;

/** Sección «Puerta» del panel (solo administración): las mismas dos herramientas que usa el rol Puerta en /puerta (escáner a pantalla completa y lista de entradas), dentro del panel. */
export default async function AdminDoorPage({ searchParams }: { searchParams: Promise<{ evento?: string }> }) {
  const raw = (await searchParams).evento;
  if (raw && !CODE.test(raw)) notFound();
  const { supabase } = await requireStaff("/admin/puerta", ["admin"]);
  const [events, assignment] = await Promise.all([
    doorEvents(supabase, [{ role: "admin", event_id: null }]),
    supabase.rpc("door_station_assignment"),
  ]);
  const picked = await pickDoorEvent(supabase, events, raw);
  return (
    <StaffPage current="puerta" title="Puerta" lead="Elegí el evento, escaneá los QR de las entradas vendidas o mirá quién ya ingresó. Solo aparecen los eventos activos por fecha.">
      <div className="door-admin">
        <DoorHome base="/admin/puerta" events={events} picked={picked} embedded />
        {assignment.error ? null : (
          <Panel title="Acceso con usuario puerta" id="acceso-puerta">
            <div className="pnl__pad"><DoorAccessForm events={events} eventId={assignment.data} /></div>
          </Panel>
        )}
      </div>
    </StaffPage>
  );
}
