import type { Metadata } from "next";
import { ContactForm } from "@/components/site-forms";
import { StaffPage } from "@/components/staff-page";
import { requireStaff } from "@/lib/auth";

export const metadata: Metadata = { title: "Producción · Contacto y redes" };
export const dynamic = "force-dynamic";

export default async function SiteContactPage() {
  const { supabase } = await requireStaff("/admin/sitio", ["admin"]);
  const { data: s, error } = await supabase.from("site_settings").select("whatsapp_number, whatsapp_message, contact_email, contact_phone, contact_address, footer_tagline, instagram_url, facebook_url, tiktok_url, youtube_url").single();
  if (error || !s) throw new Error(`No se pudieron leer los ajustes: ${error?.message}`);
  return (
    <StaffPage current="contacto" isAdmin title="Contacto y redes" lead={<>Se muestra en el pie del sitio y en el botón de WhatsApp. Lo vacío no aparece.</>}>
        <ContactForm initial={{
          whatsappNumber: s.whatsapp_number, whatsappMessage: s.whatsapp_message, contactEmail: s.contact_email ?? "", contactPhone: s.contact_phone ?? "", contactAddress: s.contact_address ?? "", footerTagline: s.footer_tagline,
          instagramUrl: s.instagram_url ?? "", facebookUrl: s.facebook_url ?? "", tiktokUrl: s.tiktok_url ?? "", youtubeUrl: s.youtube_url ?? "",
        }} />
    </StaffPage>
  );
}
