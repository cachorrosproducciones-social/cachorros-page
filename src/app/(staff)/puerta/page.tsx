import type { Metadata } from "next";
import { DoorHome } from "@/components/door-home";
import { StaffLoginScreen } from "@/components/staff-login-screen";
import { StaffTopbar } from "@/components/staff-topbar";
import { doorCodeParam } from "@/lib/door";
import { resolveDoor } from "@/lib/door-access";

export const metadata: Metadata = { title: "Puerta" };
export const dynamic = "force-dynamic";

/**
 * Puerta (/puerta): el lugar de trabajo del rol «Puerta». Sin sesión muestra el ingreso del personal; con sesión:
 * - Puerta: elige su evento y tiene dos herramientas, escanear (/puerta/escanear) y la lista de entradas (/puerta/lista). Nada más.
 * - Administración: va a su sección «Puerta» del panel (/admin/puerta), con las mismas dos herramientas.
 * - Cualquier otro rol (pagos): 404, como el resto de las superficies del personal a las que no tiene acceso.
 */
export default async function DoorPage({ searchParams }: { searchParams: Promise<{ evento?: string }> }) {
  const code = doorCodeParam((await searchParams).evento);
  const access = await resolveDoor(code, { adminHome: "/admin/puerta" });
  if (access.kind === "anon") {
    return <StaffLoginScreen door next={code ? `/puerta?evento=${code}` : "/puerta"} tag="Puerta" claim="Que empiece la noche" detail="Escaneá los QR de las entradas y mirá quién ya ingresó. Solo para el equipo de Cachorros." cta="Ingresar a la puerta" />;
  }
  return (
    <>
      <StaffTopbar station={access.kind === "station"} logoutTo="/puerta" />
      <DoorHome base="/puerta" events={access.events} picked={access.picked} list={access.kind === "user"} />
    </>
  );
}
