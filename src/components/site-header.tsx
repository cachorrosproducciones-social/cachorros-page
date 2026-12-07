import Link from "next/link";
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

export async function SiteFooter() {
  const settings = await getSiteSettings();
  return (
    <footer className="footer-rich">
      <div className="footer-rich__cols">
        <div className="footer-rich__brand">
          <Brand />
          <p className="mute" style={{ maxWidth: "32ch" }}>Salsa y bachata para encontrarnos en la pista. Córdoba, Argentina.</p>
          <SocialLinks settings={settings} />
        </div>
        <nav aria-label="Explorar"><h2>Explorar</h2><ul><li><Link href="/">Inicio</Link></li><li><Link href="/eventos">Agenda</Link></li><li><Link href="/galeria">Galería</Link></li><li><Link href="/#preguntas">Preguntas frecuentes</Link></li></ul></nav>
        <nav aria-label="Mi cuenta"><h2>Mi cuenta</h2><ul><li><Link href="/registro">Crear cuenta</Link></li><li><Link href="/ingresar">Ingresar</Link></li><li><Link href="/cuenta/entradas">Mis entradas</Link></li></ul></nav>
        <nav aria-label="Contacto"><h2>Contacto</h2><ul>
          <li><ExternalLink href={whatsappLink(settings)}>WhatsApp {whatsappDisplay(settings.whatsappNumber)}</ExternalLink></li>
          {settings.contactEmail ? <li><a href={`mailto:${settings.contactEmail}`}>{settings.contactEmail}</a></li> : null}
          {settings.contactPhone ? <li><a href={`tel:${settings.contactPhone.replace(/[^0-9+]/g, "")}`}>{settings.contactPhone}</a></li> : null}
          {settings.contactAddress ? <li><span className="mute">{settings.contactAddress}</span></li> : null}
        </ul></nav>
        <nav aria-label="Legales"><h2>Legales</h2><ul><li><Link href="/privacidad">Privacidad</Link></li><li><Link href="/condiciones">Condiciones</Link></li></ul></nav>
      </div>
      <p className="small mute">© Cachorros Producciones · Fechas, salones, precios y fotos de esta versión son material de demostración. Fotos ilustrativas: <ExternalLink href="https://commons.wikimedia.org/wiki/File:Salsa_dancing_(7564732146).jpg">Ryan</ExternalLink> y <ExternalLink href="https://commons.wikimedia.org/wiki/File:Lapic_and_johnson_salsa_shine.jpg">Joel Riedesel</ExternalLink>, <ExternalLink href="https://creativecommons.org/licenses/by/2.0">CC BY 2.0</ExternalLink>, vía Wikimedia Commons; modificadas: recorte, ajuste de tono y sombreado.</p>
    </footer>
  );
}
