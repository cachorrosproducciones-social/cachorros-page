import Image from "next/image";
import Link from "next/link";
import { getEventVenueAddress, type PublicEvent } from "@/lib/catalog";
import type { GalleryItem } from "@/lib/gallery";
import { countdownText, eventDay, eventLong, eventMonthShort, formatArs } from "@/lib/format";
import { EventPhoto } from "./event-photo";
import { EventCard, EventStatus } from "./event-row";
import { ExternalLink } from "./external-link";
import { GalleryRows } from "./gallery-rows";
import { HeroTickets } from "./hero-tickets";
import { HeroVideo } from "./hero-video";
import { Icon } from "./icons";
import { Parallax, Sr, Stagger, Words } from "./scroll-motion";
import { mercadoPago } from "@/lib/mercadopago/config";
import { getHeroMedia, type SiteSettings } from "@/lib/site-settings";
import { LinkButton } from "./ui";
import { VenueLink } from "./venue-link";

const buyHref = (e: PublicEvent | null) => (e ? `/eventos/${e.slug}` : "/eventos");

/* ------------------------------------------------------------------ Héroe */
export function HomeHero({ settings }: { settings: SiteSettings }) {
  const media = getHeroMedia(settings.heroVideoId);

  return (
    <section className="lp-hero lp-video" aria-labelledby="titulo-portada">
      {/* Sin video cargado en el panel queda el fondo tornasolado: la portada no depende de ninguna foto de ejemplo */}
      <div className="lp-hero__stage iris">
        {media ? <Image src={media.poster} alt="" fill sizes="100vw" fetchPriority="high" loading="eager" unoptimized /> : null}
      </div>
      {media ? <HeroVideo key={media.video} src={media.video} /> : null}
      <div className="lp-hero__body">
        <div className="lp-video__brand">
          <Image src="/brand/huella.png" alt="" width={120} height={108} unoptimized />
          <Image src="/brand/lettering.png" alt="Cachorros Producciones" width={420} height={58} unoptimized />
        </div>
        <h1 id="titulo-portada" className="display lp-hero__title">{settings.heroTitle}</h1>
        {settings.heroSubtitle ? <p className="lead lp-hero__lead">{settings.heroSubtitle}</p> : null}
        <HeroTickets />
      </div>
    </section>
  );
}

/* ------------------------------------------------- Próxima noche destacada */
export async function FeaturedEvent({ event: e }: { event: PublicEvent | null }) {
  if (!e) return null;
  const address = await getEventVenueAddress(e.slug);
  const canBuy = e.saleStatus === "a_la_venta";
  const left = countdownText(e.startsAt);
  return (
    <section className="band band--hot lp-feature" id="proxima-noche" aria-labelledby="t-feature">
      {/* Cartel de pista: el día, enorme y calado, detrás de la ficha; corre más lento que el scroll */}
      <div className="lp-feature__ghostwrap" aria-hidden="true">
        <Parallax as="span" from={-90} to={120} className="lp-feature__ghost">{eventDay(e.startsAt)}</Parallax>
      </div>
      <div className="page feature">
        <Sr kind="zoom" className="feature__media">
          {/* Con foto, el flyer entero y sin nada encima (la fecha ya está en «Cuándo»); sin foto, fondo y sello */}
          {e.photo ? <EventPhoto src={e.photo} alt={e.photoAlt} className="feature__flyer" /> : (
            <div className="feature__photo">
              <span className="iris" aria-hidden="true" />
              <Sr kind="stamp" className="feature__stamp">
                <span aria-hidden="true" className="feature__day">{eventDay(e.startsAt)}</span>
                <span aria-hidden="true" className="feature__mon">{eventMonthShort(e.startsAt)}</span>
              </Sr>
            </div>
          )}
        </Sr>
        <div className="feature__copy">
          <Words as="h2" id="t-feature" className="display d-l" text="La próxima noche" />
          <Words as="p" className="display d-l feature__title" text={e.title} delay={0.2} />
          <Stagger delay={0.3} className="stack">
            <Sr inherit className="feature__chips">
              <EventStatus event={e} />
              {left && canBuy ? <span className="countdown"><Icon name="wait" width={18} height={18} />{left}</span> : null}
            </Sr>
            <Sr inherit>
              <dl className="facts" style={{ margin: 0 }}>
                <div><dt>Cuándo</dt><dd>{eventLong(e.startsAt)}</dd></div>
                <div><dt>Dónde</dt><dd><VenueLink venue={e.venue} city={e.city} address={address} /></dd></div>
              </dl>
            </Sr>
            {e.summary ? <Sr inherit as="p" className="lead">{e.summary}</Sr> : null}
          </Stagger>
          {canBuy ? (
            <Sr kind="zoom" className="buy">
              <div className="buy__price">
                {e.priceCents !== null ? <span className="buy__amount num">{formatArs(e.priceCents)}</span> : null}
                <span className="buy__note">Entrada general</span>
              </div>
              <LinkButton href={`/comprar/${e.slug}`} icon="arrow" variant="hot" large>Sacá tu entrada</LinkButton>
              <p className="buy__trust"><Icon name="ok" width={18} height={18} />Te guardamos el lugar 30 minutos. Pagás por transferencia, sin salir de casa.</p>
            </Sr>
          ) : null}
          <div><LinkButton href={`/eventos/${e.slug}`} variant="ghost" small>Ver la ficha completa</LinkButton></div>
        </div>
      </div>
    </section>
  );
}

/* ----------------------------------------------------------------- Agenda */
export function MoreDates({ events }: { events: PublicEvent[] }) {
  if (events.length === 0) return null;
  return (
    <section className="page" id="proximas" aria-labelledby="t-agenda">
      <Words id="t-agenda" className="display d-l" text="También en agenda" />
      <Stagger as="ul" gap={0.12} className="agenda-grid" style={{ listStyle: "none", padding: 0, margin: 0 }}>
        {events.map((e) => <Sr inherit as="li" key={e.slug}><EventCard event={e} level={3} /></Sr>)}
      </Stagger>
      <Sr><LinkButton href="/eventos" variant="ghost" icon="arrow">Ver toda la agenda</LinkButton></Sr>
    </section>
  );
}

/* ---------------------------------------------------------- Cómo comprar */
const STEPS = [
  { t: "Creá tu cuenta", d: "Nombre, correo y contraseña. Confirmás el correo y listo." },
  { t: "Elegí y reservá", d: "Te guardamos las entradas 30 minutos, con el precio congelado." },
  { t: "Transferí y subí el comprobante", d: "Con el alias y el importe exacto. Una foto o PDF alcanza." },
  { t: "Recibí tu QR", d: "Cuando verificamos el pago, tus entradas aparecen en «Mi cuenta»." },
];

/** Los cuatro pasos son los talones de una misma entrada: salen uno tras otro, separados por líneas de corte troqueladas. */
export function HowItWorks({ event }: { event: PublicEvent | null }) {
  return (
    <section className="invert lp-how" id="como-comprar" aria-labelledby="t-como">
      <div className="page">
        <div className="lp-how__head">
          <Words id="t-como" className="display d-l" text="Cómo sacar tu entrada" />
          <Sr as="p" className="lead" delay={0.25}>Pagás por transferencia, desde el celular. Sin filas y sin app.</Sr>
        </div>
        <Stagger as="ol" gap={0.16} delay={0.1} className="lp-ticket">
          {STEPS.map((s, i) => (
            <Sr inherit kind="stub" as="li" key={s.t} className="lp-ticket__stub">
              <span className="lp-ticket__n" aria-hidden="true">{i + 1}</span>
              <h3>{s.t}</h3>
              <p>{s.d}</p>
            </Sr>
          ))}
        </Stagger>
        <Sr className="cta-row cta-row--left"><LinkButton href={buyHref(event)} icon="arrow" variant={event ? "hot" : "primary"}>{event ? "Sacá tu entrada" : "Ver agenda"}</LinkButton></Sr>
      </div>
    </section>
  );
}

/* --------------------------------------------------------------- Historia */
export function About() {
  return (
    <section id="quienes-somos" className="lp-story" aria-labelledby="t-historia">
      <div className="page lp-story__grid">
        <div className="lp-story__copy">
          <Words id="t-historia" as="h2" className="display lp-story__title" text="Quiénes somos" />
          {/* Punto y aparte sin renglón en blanco dentro de cada grupo; un renglón entre el principal y el secundario */}
          <div>
            <Sr as="p" className="lead lp-story__lead" delay={0.15}>Somos Chechu y Franco, dos amigos que hace 7 años quisieron organizar una fiesta chiquita y terminaron creando uno de los eventos más grandes de la provincia.</Sr>
            <Sr as="p" className="lead lp-story__lead" delay={0.15}>Lo que nació de nuestras ganas de celebrar la danza, hoy es el punto de encuentro de miles de personas.</Sr>
          </div>
          <div className="lp-story__more">
            <Sr as="p" className="lp-story__text" delay={0.25}>Clases, talleres, encuentros y sociales de ritmos latinos en el valle de paravachasca.</Sr>
            <Sr as="p" className="lp-story__text" delay={0.25}>Nuestro objetivo es que tengas la máxima comodidad y buen trato al momento de salir a la pista.</Sr>
          </div>
          <Sr as="p" className="firma-line"><Image src="/brand/firma.png" alt="Dance Social Friendly" width={240} height={36} unoptimized /></Sr>
        </div>
        <div className="lp-story__media">
          <Sr kind="zoom">
            <div className="about__photo lp-story__photo">
              <Image src="/quienes-somos.webp" alt="Una pareja sonríe a la cámara en la pista, bajo las luces violetas del salón" fill unoptimized sizes="(min-width:900px) 34vw, 100vw" style={{ objectFit: "cover", objectPosition: "50% 20%" }} />
            </div>
          </Sr>
        </div>
      </div>
    </section>
  );
}

/* ---------------------------------------------------------------- Galería */
const PREVIEW = 7;

/** Las primeras fotos y videos de «Ustedes!». */
export function Mosaic({ items }: { items: GalleryItem[] }) {
  const shown = items.slice(0, PREVIEW);
  return (
    <section className="lp-band lp-gallery" aria-labelledby="t-galeria">
      <div className="page lp-gallery__inner">
        <div className="lp-gallery__head">
          <div className="stack">
            <Words id="t-galeria" className="display d-l" text="Ustedes!" />
            <div>
              <Sr as="p" className="lead lp-gallery__intro" delay={0.2}>Una pista llena de amigos, sonrisas y esa energía que nos hace únicos.</Sr>
              <Sr as="p" className="lead lp-gallery__intro" delay={0.2}>Sin ustedes del otro lado, nada de esto existiría.</Sr>
            </div>
            <div>
              <Sr as="p" className="lead" delay={0.3}>Entrá a las fotos, encontrate y volvé a vivir lo que pasó en la pista.</Sr>
              <Sr as="p" className="lp-gallery__claim" delay={0.4}>¡La noche es tuya!</Sr>
            </div>
          </div>
          <Sr><LinkButton href="/galeria" variant="ghost" icon="arrow">Ver galería</LinkButton></Sr>
        </div>
        {shown.length ? (
          <Sr kind="rise">
            <GalleryRows items={shown} label="Adelanto de Ustedes!" />
          </Sr>
        ) : <p className="mute">Pronto vas a encontrar acá fotos y videos de la pista.</p>}
      </div>
    </section>
  );
}

/* -------------------------------------------------------------------- FAQ */
// Las respuestas sobre el pago siguen a la configuración, igual que las Condiciones de compra.
const faqItems = (automatic: boolean) => [
  { q: "¿Necesito cuenta para comprar?", a: "Sí. Con nombre, correo, celular y contraseña creás tu cuenta y confirmás el correo. Así tus entradas quedan guardadas y las encontrás en «Mis entradas» cuando las necesites." },
  { q: "¿Cómo se paga?", a: `Por transferencia a la cuenta de Cachorros. Al reservar te mostramos el alias y el importe exacto, y te guardamos las entradas 30 minutos. ${automatic ? "Después presentás el comprobante (foto o PDF) desde tu pedido." : "Después subís el comprobante (foto o PDF, hasta 5 MB)."}` },
  { q: "¿Cuánto tarda la verificación?", a: automatic
    ? "Buscamos tu transferencia apenas presentás el comprobante. Mientras tanto tu pedido figura «En revisión» y el resultado lo ves en «Mi cuenta». Si no podemos verificarla y no tenemos el archivo, el pedido te lo pide: tenés 24 horas para subirlo o las entradas vuelven a la venta."
    : "Una persona revisa tu comprobante. Mientras tanto tu pedido figura «En revisión» y te avisamos el resultado por correo." },
  { q: "¿Cómo entro al evento?", a: "Mostrás el QR de «Mis entradas» en la puerta. Cada QR se escanea una sola vez. Abrí tus entradas antes de llegar al salón: una vez cargadas, el QR se ve aunque pierdas señal." },
  { q: "¿Se pueden devolver las entradas?", a: "No hay devoluciones: cada entrada corresponde a una fecha determinada. Si tenés un problema con tu compra o con tu pago, escribinos por WhatsApp o Instagram y lo resolvemos." },
  { q: "¿Y si se agota?", a: "La ficha muestra «Agotado». Si se libera algún cupo, lo vas a ver ahí." },
];

export function Faq() {
  const items = faqItems(mercadoPago() !== null);
  return (
    <section className="lp-band lp-band--alt" id="preguntas" aria-labelledby="t-faq">
      <div className="page faq-wrap">
        <div className="stack">
          <Words id="t-faq" className="display d-l" text="Preguntas frecuentes" />
          <Sr as="p" className="lead" delay={0.2}>Lo que más nos preguntan antes de comprar. Si te queda una duda, escribinos por Instagram.</Sr>
        </div>
        <Stagger gap={0.07} className="faq">
          {items.map((f, i) => (
            <Sr inherit key={f.q}>
              <details name="faq" open={i === 0}>
                <summary>{f.q}<span className="faq__icon" aria-hidden="true" /></summary>
                <p>{f.a}</p>
              </details>
            </Sr>
          ))}
        </Stagger>
        <p className="small mute faq-note">El detalle está en las <Link href="/condiciones">Condiciones de compra</Link> y la <Link href="/privacidad">Política de privacidad</Link>.</p>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------ Cierre / CTA */
export function FinalCta({ event: e, settings }: { event: PublicEvent | null; settings: SiteSettings }) {
  return (
    <section className="finale lp-finale" aria-labelledby="t-final">
      <Parallax from={-70} to={70} className="lp-finale__bg">
        <Image className="finale__bg" src="/img-footer.webp" alt="" fill unoptimized sizes="100vw" style={{ objectPosition: "50% 55%" }} />
      </Parallax>
      <div className="finale__inner">
        <Words id="t-final" className="display d-xl" text="El próximo Cachorros te espera" />
        <Sr as="p" className="lead" delay={0.35}>Sacá tu entrada antes de que se agoten. Las noches se viven, no se describen.</Sr>
        <Sr className="cta-row" kind="zoom" delay={0.5}>
          <LinkButton href={e?.saleStatus === "a_la_venta" ? `/comprar/${e.slug}` : "/eventos"} icon="arrow" variant={e ? "hot" : "primary"} large>{e ? "Sacá tu entrada" : "Ver agenda"}</LinkButton>
          {settings.instagramUrl ? <ExternalLink className="btn btn--ghost" href={settings.instagramUrl}>Seguinos en Instagram</ExternalLink> : null}
        </Sr>
      </div>
    </section>
  );
}
