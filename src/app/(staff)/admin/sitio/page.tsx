import type { Metadata } from "next";
import { ContactForm } from "@/components/site-forms";
import { StaffPage } from "@/components/staff-page";
import { requireStaff } from "@/lib/auth";

export const metadata: Metadata = { title: "Producción · Contacto y redes" };
export const dynamic = "force-dynamic";

export default async function SiteContactPage() {
  const { supabase } = await requireStaff("/admin/sitio", ["admin"]);
  const { data: s, error } = await supabase.from("site_settings").select("whatsapp_number, whatsapp_message, contact_email, contact_phone, contact_address, instagram_url, facebook_url, tiktok_url, youtube_url, hero_image, hero_alt, hero_title, hero_subtitle, theme, updated_at").single();
  if (error || !s) throw new Error(`No se pudieron leer los ajustes: ${error?.message}`);
  return (
    <StaffPage current="contacto" isAdmin title="Contacto y redes" lead={<>Lo que cargues acá se muestra en el pie del sitio y en el botón de WhatsApp. Lo que dejes vacío, no se muestra.</>} width="narrow">
        <ContactForm initial={{
          whatsappNumber: s.whatsapp_number, whatsappMessage: s.whatsapp_message, contactEmail: s.contact_email ?? "", contactPhone: s.contact_phone ?? "", contactAddress: s.contact_address ?? "",
          instagramUrl: s.instagram_url ?? "", facebookUrl: s.facebook_url ?? "", tiktokUrl: s.tiktok_url ?? "", youtubeUrl: s.youtube_url ?? "",
        }} />
    </StaffPage>
  );
}
