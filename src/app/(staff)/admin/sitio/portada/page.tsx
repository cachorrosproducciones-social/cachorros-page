import type { Metadata } from "next";
import { HeroSlides } from "@/components/hero-slides";
import { HeroForm } from "@/components/site-forms";
import { StaffPage } from "@/components/staff-page";
import { requireStaff } from "@/lib/auth";
import { mediaUrl } from "@/lib/site-settings";

export const metadata: Metadata = { title: "Producción · Portada" };
export const dynamic = "force-dynamic";

const MAX_SLIDES = 3;
const HINT = "Foto horizontal de al menos 1600 px de ancho, con la gente bailando hacia el centro. JPG, PNG o WebP, hasta 5 MB.";

export default async function HeroPage() {
  const { supabase } = await requireStaff("/admin/sitio/portada", ["admin"]);
  const [{ data: s, error }, { data: slides, error: slidesError }] = await Promise.all([
    supabase.from("site_settings").select("hero_title, hero_subtitle").single(),
    supabase.from("hero_slides").select("position, image_path, alt").order("position"),
  ]);
  if (error || !s) throw new Error(`No se pudieron leer los ajustes: ${error?.message}`);
  if (slidesError) throw new Error(`No se pudieron leer las imágenes de la portada: ${slidesError.message}`);
  const list = (slides ?? []).map((sl) => ({ position: sl.position, src: mediaUrl(sl.image_path), alt: sl.alt }));

  return (
    <StaffPage current="portada" isAdmin title="Portada" lead={<>Lo primero que se ve al entrar al sitio: hasta {MAX_SLIDES} fotos que se alternan solas, con el título y la bajada encima.
          El orden de acá es el orden en que aparecen; la primera también se usa en el cierre de la página de inicio.</>} width="narrow">
      <HeroSlides slides={list} max={MAX_SLIDES} hint={HINT} />
      <HeroForm initial={{ heroTitle: s.hero_title, heroSubtitle: s.hero_subtitle }} />
    </StaffPage>
  );
}
