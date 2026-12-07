import type { Metadata } from "next";
import { MpAssist } from "@/components/mp-assist";
import { StaffPage } from "@/components/staff-page";
import { requireStaff } from "@/lib/auth";

export const metadata: Metadata = { title: "Producción · Mercado Pago" };
export const dynamic = "force-dynamic";

export default async function MercadoPagoPage() {
  const { roles } = await requireStaff("/admin/mercadopago", ["admin", "payments"]);
  return (
    <StaffPage current="mercadopago" isAdmin={roles.includes("admin")} title="Conciliar con Mercado Pago" lead={<>Subí el reporte «Todas las transacciones» y mirá qué pedidos coinciden de forma inequívoca. Cada confirmación usa la misma operación auditada que la conciliación manual.</>} width="narrow">
        <MpAssist />
    </StaffPage>
  );
}
