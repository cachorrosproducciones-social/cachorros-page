import type { Metadata } from "next";
import { ThemePicker } from "@/components/site-forms";
import { StaffPage } from "@/components/staff-page";
import { requireStaff } from "@/lib/auth";
import { DEFAULT_THEME, isThemeId } from "@/lib/themes";

export const metadata: Metadata = { title: "Producción · Apariencia" };
export const dynamic = "force-dynamic";

export default async function AppearancePage() {
  const { supabase } = await requireStaff("/admin/sitio/apariencia", ["admin"]);
  const { data: s } = await supabase.from("site_settings").select("theme").single();
  return (
    <StaffPage current="apariencia" isAdmin title="Apariencia" lead={<>Cambiá el color de acento del sitio según la temática de la temporada. Todos los temas cumplen contraste de accesibilidad.</>} width="normal">
        <ThemePicker initial={isThemeId(s?.theme) ? s.theme : DEFAULT_THEME} />
    </StaffPage>
  );
}
