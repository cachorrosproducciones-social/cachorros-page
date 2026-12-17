import Link from "next/link";
import type { ReactNode } from "react";
import { ExternalLink } from "./external-link";
import { getSiteSettings, whatsappDisplay, whatsappLink } from "@/lib/site-settings";

/** Fecha del texto publicado. Si cambia el texto, cambiá la fecha y publicá una versión nueva en `legal_documents`. */
const LEGAL_UPDATED = "16 de diciembre de 2026";

export interface LegalSection { id: string; title: string; body: ReactNode }

/**
 * Armazón de los textos legales: título, índice con enlaces a cada sección, texto y canales de contacto (los del panel
 * «Contacto y redes»). En escritorio el índice queda fijo al costado.
 */
export async function LegalPage({ title, intro, sections, other }: { title: string; intro: ReactNode; sections: LegalSection[]; other: { href: string; label: string } }) {
  const s = await getSiteSettings();
  const all = [...sections, {
    id: "contacto-legal",
    title: "Contacto",
    body: (
      <>
        <p>Para consultas, reclamos o pedidos sobre tus datos, escribinos por cualquiera de estos canales:</p>
        <ul>
          <li>WhatsApp: <ExternalLink href={whatsappLink(s)}>{whatsappDisplay(s.whatsappNumber)}</ExternalLink></li>
          {s.contactEmail ? <li>Correo: <a href={`mailto:${s.contactEmail}`}>{s.contactEmail}</a></li> : null}
          {s.instagramUrl ? <li><ExternalLink href={s.instagramUrl}>Instagram de Cachorros Producciones</ExternalLink></li> : null}
          {s.contactAddress ? <li>Zona: {s.contactAddress}</li> : null}
        </ul>
      </>
    ),
  }];
  return (
    <div className="page legal">
      <header className="legal__head">
        <h1 className="display d-l">{title}</h1>
        <p className="small mute">Última actualización: {LEGAL_UPDATED}</p>
        <div className="legal__intro">{intro}</div>
      </header>
      <nav className="legal__toc" aria-label="En esta página">
        <h2>En esta página</h2>
        <ol>{all.map((x) => <li key={x.id}><a href={`#${x.id}`}>{x.title}</a></li>)}</ol>
        <p><Link href={other.href}>{other.label} →</Link></p>
      </nav>
      <article className="legal__body">
        {all.map((x) => (
          <section key={x.id} id={x.id} aria-labelledby={`h-${x.id}`}>
            <h2 id={`h-${x.id}`}>{x.title}</h2>
            {x.body}
          </section>
        ))}
      </article>
    </div>
  );
}
