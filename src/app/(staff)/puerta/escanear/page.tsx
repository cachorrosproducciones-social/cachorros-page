import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { DoorScanner } from "@/components/door-scanner";
import { doorCodeParam } from "@/lib/door";
import { resolveDoor } from "@/lib/door-access";

export const metadata: Metadata = { title: "Puerta · Escáner" };
export const dynamic = "force-dynamic";

/** Escáner a pantalla completa (sin barra ni menú). Lo usan el rol Puerta, la administración y la estación con clave. */
export default async function ScanPage({ searchParams }: { searchParams: Promise<{ evento?: string }> }) {
  const code = doorCodeParam((await searchParams).evento);
  const access = await resolveDoor(code);
  if (access.kind === "anon") redirect(code ? `/puerta?evento=${code}` : "/puerta");
  if (!access.picked) redirect("/puerta");
  const back = access.isAdmin ? `/admin/puerta?evento=${access.picked.event.code}` : `/puerta?evento=${access.picked.event.code}`;
  return <DoorScanner key={access.picked.event.id} eventId={access.picked.event.id} eventTitle={access.picked.event.title} initialEntered={access.picked.entered} initialActive={access.picked.active} backHref={back} />;
}
