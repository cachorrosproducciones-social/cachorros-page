import type { Metadata } from "next";
import { EventForm } from "@/components/event-admin";
import { StaffPage } from "@/components/staff-page";
import { requireStaff } from "@/lib/auth";

export const metadata: Metadata = { title: "Producción · Nuevo evento" };
export const dynamic = "force-dynamic";

export default async function NewEventPage() {
  const { supabase } = await requireStaff("/admin/eventos/nuevo", ["admin"]);
  const { data: venues } = await supabase.from("venues").select("id, name, city").order("name");
  return (
    <StaffPage
      current="eventos"
      width="narrow"
      back={{ href: "/admin/eventos", label: "Eventos" }}
      title="Nuevo evento"
      lead="Se crea como borrador: no se ve en el sitio hasta que lo publiques. Las tandas y la foto se cargan después de crearlo."
    >
      <EventForm event={null} venues={venues ?? []} batches={[]} />
    </StaffPage>
  );
}
