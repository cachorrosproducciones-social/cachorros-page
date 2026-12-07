import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import { StaffLoginForm } from "@/components/staff-login-form";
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
  return (
    <div className="door-in">
      <div className="door-in__brand">
        <div className="door-in__mark">
          <Image src="/brand/huella.png" alt="Cachorros Producciones" width={120} height={108} unoptimized priority />
          <Image src="/brand/lettering.png" alt="" width={420} height={58} unoptimized priority />
        </div>
        <div className="door-in__claim">
          <span className="door-in__tag">Panel de producción</span>
          <p aria-hidden="true">Detrás de la pista</p>
          <small>Pedidos, fechas, cupos, puerta y sitio. Solo para el equipo de Cachorros.</small>
        </div>
      </div>
      <div className="door-in__form">
        <div className="door-in__card">
          <h1>Ingreso del personal</h1>
          <p>Entrá con tu cuenta del equipo. Esta sesión es aparte de la del sitio: no cierra ni abre la de comprador.</p>
          <StaffLoginForm next={next} />
          <p className="door-in__aside">¿Buscás tus entradas? <Link prefetch={false} href="/ingresar">Ingresá desde el sitio</Link> con tu cuenta de comprador.</p>
        </div>
      </div>
    </div>
  );
}
