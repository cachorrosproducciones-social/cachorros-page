import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DoorStation } from "@/components/door-station";
import { StaffPage } from "@/components/staff-page";
import { requireStaff } from "@/lib/auth";
import { doorEvents, pickDoorEvent } from "@/lib/door";

export const metadata: Metadata = { title: "Panel · Puerta" };
export const dynamic = "force-dynamic";

const CODE = /^cs[0-9]{4,}$/i;

/** Sección «Puerta» del panel (solo administración): el mismo puesto que usa el rol Puerta en /puerta, dentro del panel. */
export default async function AdminDoorPage({ searchParams }: { searchParams: Promise<{ evento?: string }> }) {
  const raw = (await searchParams).evento;
  if (raw && !CODE.test(raw)) notFound();
  const { supabase } = await requireStaff("/admin/puerta", ["admin"]);
  const events = await doorEvents(supabase, [{ role: "admin", event_id: null }]);
  const picked = await pickDoorEvent(supabase, events, raw);
  return (
    <StaffPage current="puerta" title="Puerta" lead="Elegí el evento y escaneá los QR de las entradas vendidas. Solo aparecen los eventos activos por fecha." width="narrow">
      <DoorStation base="/admin/puerta" events={events} picked={picked} embedded />
    </StaffPage>
  );
}
