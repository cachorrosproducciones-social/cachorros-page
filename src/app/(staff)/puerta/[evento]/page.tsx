import { notFound, permanentRedirect } from "next/navigation";
import { getEventBySlug } from "@/lib/catalog";
import { createPublicClient } from "@/lib/supabase/server";

type Props = { params: Promise<{ evento: string }> };

/** Dirección vieja de la puerta (/puerta/<slug>): lleva a /puerta con ese evento elegido. Los permisos se comprueban allá. */
export default async function OldDoorPage({ params }: Props) {
  const slug = (await params).evento;
  const e = await getEventBySlug(slug);
  if (!e) notFound();
  const { data } = await createPublicClient().from("events").select("code").eq("id", e.id).maybeSingle();
  if (!data) notFound();
  permanentRedirect(`/puerta?evento=${data.code}`);
}
