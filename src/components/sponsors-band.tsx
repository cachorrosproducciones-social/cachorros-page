import type { Sponsor } from "@/lib/sponsors";
import { Sr, Words } from "./scroll-motion";
import { SponsorsStrip } from "./sponsors-strip";

/**
 * «Nos acompañan»: los sponsors como los sellos y auspiciantes impresos en la contratapa de una funda. Una tira de cartulina
 * a sangre con los logos en casilleros iguales entre filetes de tinta; si no entran en la pantalla, la tira pasa sola
 * (ver SponsorsStrip). Sin sponsors cargados, la banda no existe.
 */
export function SponsorsBand({ sponsors }: { sponsors: Sponsor[] }) {
  if (sponsors.length === 0) return null;
  return (
    <section className="lp-band lp-sponsors" aria-labelledby="t-sponsors">
      <div className="page lp-sponsors__head">
        <Words id="t-sponsors" className="display d-l" text="Nos acompañan" />
        <Sr as="p" className="lp-sponsors__kicker" delay={0.15}>Gracias a quienes hacen posible cada noche</Sr>
      </div>
      <SponsorsStrip sponsors={sponsors} />
    </section>
  );
}
