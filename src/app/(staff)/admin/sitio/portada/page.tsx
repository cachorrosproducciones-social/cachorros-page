import type { Metadata } from "next";
import { saveSlideAltAction } from "@/app/(staff)/admin/sitio/actions";
import { ImageReplacer } from "@/components/image-replacer";
import { HeroForm } from "@/components/site-forms";
import { SlideTools } from "@/components/slide-tools";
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
  const list = slides ?? [];
  const next = list.length + 1;

  return (
    <StaffPage current="portada" isAdmin title="Portada" lead={<>Lo primero que se ve al entrar al sitio: hasta {MAX_SLIDES} fotos que se alternan solas, con el título y la bajada encima.
          El orden de acá es el orden en que aparecen; la primera también se usa en el cierre de la página de inicio.</>} width="narrow">

        <section className="stack" aria-labelledby="t-carrusel">
          <h2 id="t-carrusel" className="h-ui">Imágenes del carrusel · {list.length} de {MAX_SLIDES}</h2>
          {/* Una sola lista con key = posición: al agregar, la tarjeta «Agregar imagen N» pasa a ser «Imagen N» sin volver
              a montarse, y al reemplazar tampoco se monta de nuevo. Así no se pierde el mensaje de confirmación. */}
          {[
            ...list.map((sl) => (
              <ImageReplacer
                key={sl.position}
                title={`Imagen ${sl.position}`}
                target={`slide:${sl.position}`}
                currentSrc={mediaUrl(sl.image_path)}
                currentAlt={sl.alt}
                hint={HINT}
                onSaveAlt={saveSlideAltAction.bind(null, sl.position)}
                extra={<SlideTools position={sl.position} count={list.length} />}
              />
            )),
            next <= MAX_SLIDES ? (
              <ImageReplacer
                key={next}
                title={`Agregar imagen ${next}`}
                target={`slide:${next}`}
                currentSrc={null}
                currentAlt=""
                hint={HINT}
                emptyNote="Todavía no hay imagen en este lugar."
              />
            ) : null,
          ]}
          {next > MAX_SLIDES ? <p className="small mute">Ya están las {MAX_SLIDES} imágenes. Para cambiar una, reemplazala o quitala primero.</p> : null}
        </section>

        <HeroForm initial={{ heroTitle: s.hero_title, heroSubtitle: s.hero_subtitle }} />
    </StaffPage>
  );
}
