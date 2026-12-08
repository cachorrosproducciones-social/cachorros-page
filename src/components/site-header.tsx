import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { Brand } from "./brand";
import { ExternalLink } from "./external-link";
import { SocialLinks } from "./social-links";
import { listUpcoming, pickNextOnSale } from "@/lib/catalog";
import { getSiteSettings, whatsappDisplay, whatsappLink } from "@/lib/site-settings";
import { SiteNav } from "./site-nav";

export async function SiteHeader() {
  const next = pickNextOnSale(await listUpcoming().catch(() => []));
  return (
    <header className="appbar">
      <Brand />
      <SiteNav ctaHref={next ? `/eventos/${next.slug}` : "/eventos"} />
    </header>
  );
}

/**
 * Pie del sitio («contratapa»): la marca, un solo bloque de contacto y redes (filas rótulo · valor entre filetes) y una franja de base
 * con el año, los legales y el crédito de quien hizo el sitio. La navegación ya está en la cabecera, el menú y la barra inferior.
 */
export async function SiteFooter() {
  const settings = await getSiteSettings();
  const rows: { k: string; v: ReactNode }[] = [
    { k: "WhatsApp", v: <ExternalLink href={whatsappLink(settings)}>{whatsappDisplay(settings.whatsappNumber)}</ExternalLink> },
    ...(settings.contactEmail ? [{ k: "Correo", v: <a href={`mailto:${settings.contactEmail}`}>{settings.contactEmail}</a> }] : []),
    ...(settings.contactPhone ? [{ k: "Teléfono", v: <a href={`tel:${settings.contactPhone.replace(/[^0-9+]/g, "")}`}>{settings.contactPhone}</a> }] : []),
    ...(settings.contactAddress ? [{ k: "Dónde", v: <span>{settings.contactAddress}</span> }] : []),
    ...([settings.instagramUrl, settings.facebookUrl, settings.tiktokUrl, settings.youtubeUrl].some(Boolean) ? [{ k: "Redes", v: <SocialLinks settings={settings} /> }] : []),
  ];
  return (
    <footer className="footer-rich">
      <div className="foot__top">
        <div className="foot__brand">
          <Brand />
          <p className="foot__tag">Salsa y bachata para encontrarnos en la pista. Córdoba, Argentina.</p>
        </div>
        <section className="foot__contact" aria-labelledby="pie-contacto">
          <h2 id="pie-contacto" className="foot__h">Contacto y redes</h2>
          <dl className="foot__rows">
            {rows.map((r) => <div key={r.k}><dt>{r.k}</dt><dd>{r.v}</dd></div>)}
          </dl>
        </section>
      </div>
      <div className="foot__base">
        <p className="foot__copy">© {new Date().getFullYear()} Cachorros Producciones</p>
        <nav aria-label="Legales" className="foot__legal"><Link href="/privacidad">Privacidad</Link><Link href="/condiciones">Condiciones</Link></nav>
        <ExternalLink href="https://gecdigital.dev/" className="foot__credit">
          <Image src="/logo-gec-sm.png" alt="" width={120} height={101} unoptimized className="foot__credit-logo" />
          <span>Creado por <b>GEC Soluciones Digitales</b></span>
        </ExternalLink>
      </div>
    </footer>
  );
}
