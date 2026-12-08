import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { StaffLoginScreen } from "@/components/staff-login-screen";
import { safeNext } from "@/lib/auth";
import { getStaffUser } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Ingreso del personal", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

/**
 * Puerta de entrada del panel. No está enlazada desde el sitio público y usa su PROPIA sesión (cookie del personal):
 * entrar acá no abre ni cierra la sesión de comprador del sitio. Se ve distinta del ingreso de compradores a propósito.
 */
export default async function StaffLoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const next = safeNext((await searchParams).next, "/admin");
  const { supabase, user } = await getStaffUser();
  if (user) {
    const { data: roles } = await supabase.from("staff_roles").select("role");
    if (roles?.length) redirect(next);
  }
  return <StaffLoginScreen next={next} tag="Panel de producción" claim="Detrás de la pista" detail="Pedidos, fechas, cupos, puerta y sitio. Solo para el equipo de Cachorros." cta="Ingresar al panel" />;
}
