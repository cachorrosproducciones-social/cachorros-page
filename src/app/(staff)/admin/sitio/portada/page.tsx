import type { Metadata } from "next";
import { HeroVideoForm } from "@/components/hero-video-form";
import { AccentPicker, HeroForm } from "@/components/site-forms";
import { StaffPage } from "@/components/staff-page";
import { requireStaff } from "@/lib/auth";
import { getHeroMedia } from "@/lib/site-settings";
import { DEFAULT_ACCENT, DEFAULT_OPACITY, isHexColor, isOpacity } from "@/lib/themes";

export const metadata: Metadata = { title: "Producción · Portada y apariencia" };
export const dynamic = "force-dynamic";


export default async function HeroPage() {
  const { supabase } = await requireStaff("/admin/sitio/portada", ["admin"]);
  const { data: s, error } = await supabase.from("site_settings").select("hero_title, hero_subtitle, hero_video_id, accent_color, accent_opacity").single();
  if (error || !s) throw new Error(`No se pudieron leer los ajustes: ${error?.message}`);

  return (
    <StaffPage current="portada" isAdmin title="Portada y apariencia" lead="Editá el video y la frase que se ven al entrar al sitio, y el color de acento de todo el sitio.">
      <div className="duo">
        <HeroVideoForm media={getHeroMedia(s.hero_video_id)} />
        <HeroForm initial={{ heroTitle: s.hero_title, heroSubtitle: s.hero_subtitle }} />
      </div>
      <section className="stack" aria-labelledby="apariencia">
        <h2 id="apariencia" className="h-ui">Color del sitio</h2>
        <p className="mute">Elegí el color de acento con el selector: color, tono, saturación, luminosidad y transparencia. Se controla que el texto de los botones siga leyéndose bien.</p>
        <AccentPicker initialColor={isHexColor(s.accent_color) ? s.accent_color : DEFAULT_ACCENT} initialOpacity={isOpacity(s.accent_opacity) ? s.accent_opacity : DEFAULT_OPACITY} />
      </section>
    </StaffPage>
  );
}
