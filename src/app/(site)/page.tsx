import { About, Faq, FeaturedEvent, FinalCta, HomeHero, HowItWorks, MoreDates, Mosaic } from "@/components/landing";
import { Marquee } from "@/components/marquee";
import { MotionScope } from "@/components/motion-provider";
import { SponsorsBand } from "@/components/sponsors-band";
import { listGallery, listUpcoming, pickNextOnSale } from "@/lib/catalog";
import { coversAsGallery, listGalleryItems } from "@/lib/gallery";
import { getHeroSlides, getSiteSettings } from "@/lib/site-settings";
import { getSponsors } from "@/lib/sponsors";

export const dynamic = "force-dynamic"; // lee el catálogo en cada pedido; la caché por revalidación se evalúa en F06

export default async function HomePage() {
  const [upcoming, gallery, settings, slides, pieces, sponsors] = await Promise.all([listUpcoming(), listGallery(), getSiteSettings(), getHeroSlides(), listGalleryItems(), getSponsors()]);
  const next = pickNextOnSale(upcoming);
  const more = upcoming.filter((e) => e.slug !== next?.slug);
  // Un solo ámbito de Motion para toda la portada: carga solo las funciones de animación DOM y respeta «reducir movimiento».
  return (
    <MotionScope>
      <HomeHero event={next} settings={settings} slides={slides} />
      <Marquee />
      <FeaturedEvent event={next} />
      <MoreDates events={more} />
      <HowItWorks event={next} />
      <About />
      <Mosaic items={pieces.length ? pieces : coversAsGallery(gallery)} />
      <SponsorsBand sponsors={sponsors} />
      <Faq />
      <FinalCta event={next} settings={settings} image={slides[0]!} />
    </MotionScope>
  );
}
