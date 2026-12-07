import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DoorScanner } from "@/components/door-scanner";
import { StaffTopbar } from "@/components/staff-topbar";
import { requireStaff } from "@/lib/auth";
import { getEventBySlug } from "@/lib/catalog";

type Props = { params: Promise<{ evento: string }> };

export const metadata: Metadata = { title: "Puerta" };
export const dynamic = "force-dynamic";

export default async function DoorPage({ params }: Props) {
  const slug = (await params).evento;
  const e = await getEventBySlug(slug);
  if (!e) notFound();
  // Puerta: operadores asignados a ese evento (o con alcance global) y administración.
  const { supabase } = await requireStaff(`/puerta/${slug}`, ["admin", "door"], e.id);
  const { data } = await supabase.rpc("door_stats", { p_event_id: e.id });
  return (
    <>
      <StaffTopbar />
      <DoorScanner eventId={e.id} eventTitle={e.title} initialEntered={data?.[0]?.entered_n ?? 0} initialActive={data?.[0]?.total_n ?? 0} />
    </>
  );
}
