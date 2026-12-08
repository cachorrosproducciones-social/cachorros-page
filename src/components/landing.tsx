import Image from "next/image";
import Link from "next/link";
import type { CSSProperties } from "react";
import type { PublicEvent } from "@/lib/catalog";
import type { GalleryItem } from "@/lib/gallery";
import { countdownText, eventDay, eventLong, eventMonthShort, eventTime, eventWeekdayShort, formatArs } from "@/lib/format";
import { EventCard, EventStatus } from "./event-row";
import { ExternalLink } from "./external-link";
import { GalleryGrid, GalleryMoreTile } from "./gallery-grid";
import { HeroCarousel } from "./hero-carousel";
import { Icon } from "./icons";
import { Parallax, Sr, Stagger, Words } from "./scroll-motion";
import type { HeroSlide, SiteSettings } from "@/lib/site-settings";
import { LinkButton } from "./ui";

const buyHref = (e: PublicEvent | null) => (e ? `/eventos/${e.slug}` : "/eventos");

/* ------------------------------------------------------------------ Héroe */
/** El titular sube palabra por palabra. Solo CSS: se ve aunque no cargue JS y queda quieto con «reducir movimiento». */
function RisingWords({ text }: { text: string }) {
  const words = text.split(/\s+/).filter(Boolean);
  return words.map((w, i) => (
    <span key={i}>
      <span className="rise" style={{ "--i": i } as CSSProperties}><span>{w}</span></span>
      {i < words.length - 1 ? " " : null}
    </span>
  ));
}

export function HomeHero({ event: e, settings, slides }: { event: PublicEvent | null; settings: SiteSettings; slides: HeroSlide[] }) {
  return (
    <HeroCarousel slides={slides} labelledBy="titulo-portada" footer={e ? (
      <Link href={`/eventos/${e.slug}`} className="nextbar lp-hero__next">
        <span className="nextbar__date" aria-hidden="true"><b>{eventDay(e.startsAt)}</b><span>{eventMonthShort(e.startsAt)}</span></span>
        <span className="nextbar__body">
          <b className="nextbar__title">{e.title}</b>
          <span className="mute">{eventWeekdayShort(e.startsAt)} · {eventTime(e.startsAt)} · {e.venue}, {e.city}</span>
        </span>
        <span className="nextbar__go">{e.priceCents !== null ? <span className="num">{formatArs(e.priceCents)}</span> : null}<span className="nextbar__cta">{e.saleStatus === "a_la_venta" ? "Sacá tu entrada" : "Ver la fecha"}<Icon name="arrow" width={20} height={20} /></span></span>
      </Link>
    ) : null}>
      <div className="lp-hero__body">
        <div className="lp-hero__copy">
          <h1 id="titulo-portada" className="display lp-hero__title"><RisingWords text={settings.heroTitle} /></h1>
          {settings.heroSubtitle ? <p className="lead lp-hero__lead">{settings.heroSubtitle}</p> : null}
          <ul className="sr-only" aria-label="Ritmos"><li>Salsa</li><li>Bachata</li></ul>
          <div className="lp-hero__actions">
            <Link href={buyHref(e)} className="ticketbtn">
              <span className="ticketbtn__main">{e ? "Sacá tu entrada" : "Ver agenda"}</span>
              <span className="ticketbtn__stub" aria-hidden="true"><Icon name="arrow" width={22} height={22} /></span>
            </Link>
            <Link href="/eventos" className="textlink">Ver próximas fechas<Icon name="arrow" width={18} height={18} /></Link>
          </div>
        </div>
        {/* El disco: surcos, anillo con el conteo (gira despacio) y la etiqueta con huella y lettering (quieta, sin deformar). El brillo
            queda fijo mientras el disco gira, como la luz sobre un vinilo. */}
        <div className="lp-seal" aria-hidden="true">
          <svg viewBox="0 0 200 200" className="lp-seal__ring">
            <defs><path id="seal-circle" d="M100,100 m-80,0 a80,80 0 1,1 160,0 a80,80 0 1,1 -160,0" /></defs>
            <text><textPath href="#seal-circle" textLength="500" lengthAdjust="spacing">SALSA · 1 2 3 · 5 6 7 · BACHATA · 1 2 3 TAP · </textPath></text>
          </svg>
          <div className="lp-seal__mark">
            <Image src="/brand/huella.png" alt="" width={120} height={108} unoptimized className="lp-seal__paw" />
            <Image src="/brand/lettering.png" alt="" width={420} height={58} unoptimized className="lp-seal__word" />
          </div>
          <span className="lp-seal__sheen" />
        </div>
      </div>

    </HeroCarousel>
  );
}

/* ------------------------------------------------- Próxima noche destacada */
export function FeaturedEvent({ event: e }: { event: PublicEvent | null }) {
  if (!e) return null;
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
          <div className="feature__photo">
            <Image src={e.photo} alt={e.photoAlt} fill unoptimized sizes="(min-width:900px) 45vw, 100vw" style={{ objectFit: "cover", objectPosition: e.photoPosition }} />
            <Sr kind="stamp" className="feature__stamp">
              <span aria-hidden="true" className="feature__day">{eventDay(e.startsAt)}</span>
              <span aria-hidden="true" className="feature__mon">{eventMonthShort(e.startsAt)}</span>
            </Sr>
          </div>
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
                <div><dt>Dónde</dt><dd>{e.venue}, {e.city}</dd></div>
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
  { t: "Recibí tu QR", d: "Cuando verificamos el pago, tus entradas aparecen en «Mis entradas»." },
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
/** Datos confirmados (PRODUCT.md): nada de cifras sin validar. Se leen como talones de una entrada, que es la forma propia de la marca. */
const STUBS = [
  { n: "7", t: "años", d: "de pista, desde agosto de 2019" },
  { n: "2", t: "ritmos", d: "salsa y bachata" },
  { n: "1", t: "valle", d: "salones de Paravachasca" },
];

/**
 * La historia, en una banda propia (no comparte pantalla con la galería): titular con el 7 calado detrás y «bailando» en la luz
 * del tema, dos párrafos, los datos como talones troquelados y la firma; al lado, la foto vertical con un halo de escenario.
 */
export function About() {
  return (
    <section className="lp-story" aria-labelledby="t-historia">
      <div className="page lp-story__grid">
        <div className="lp-story__copy">
          <Words id="t-historia" as="h2" className="display lp-story__title" text="Siete años bailando" />
          <Sr as="p" className="lead lp-story__lead" delay={0.15}>Cachorros Producciones organiza noches y encuentros de salsa y bachata en Córdoba, con distintos formatos y salones del Valle de Paravachasca. En agosto de 2026 celebramos siete años de actividad.</Sr>
          <Sr as="p" className="lp-story__text" delay={0.25}>Armamos noches para bailar de corrido y encuentros para conocernos y bailar sin apuro.</Sr>
          <Stagger as="ul" gap={0.12} className="lp-stubs">
            {STUBS.map((x) => (
              <Sr inherit as="li" key={x.t} className="lp-stub">
                <b className="lp-stub__n">{x.n}</b>
                <span className="lp-stub__t">{x.t}</span>
                <span className="lp-stub__d">{x.d}</span>
              </Sr>
            ))}
          </Stagger>
          <Sr as="p" className="firma-line"><Image src="/brand/firma.png" alt="Dance Social Friendly" width={240} height={36} unoptimized /></Sr>
        </div>
        <div className="lp-story__media">
          <Parallax as="span" from={80} to={-80} className="lp-about__seven"><span aria-hidden="true">7</span></Parallax>
          <Sr kind="zoom">
          <div className="about__photo lp-story__photo">
            <Image src="/media/pista-01.jpg" alt="Pareja bailando y sonriendo en la pista" fill unoptimized sizes="(min-width:900px) 34vw, 100vw" style={{ objectFit: "cover", objectPosition: "50% 25%" }} />
          </div>
          </Sr>
        </div>
      </div>
    </section>
  );
}

/* ---------------------------------------------------------------- Galería */
const PREVIEW = 7;

/**
 * «Así se baila»: adelanto de la galería en banda propia. Grilla estilo Pinterest con las primeras piezas (fotos y videos) y un
 * casillero final que lleva a la galería completa. Sin piezas cargadas se arma con las fotos de las ediciones (lib/gallery).
 */
export function Mosaic({ items }: { items: GalleryItem[] }) {
  if (items.length === 0) return null;
  const shown = items.slice(0, PREVIEW);
  return (
    <section className="lp-band lp-gallery" aria-labelledby="t-galeria">
      <div className="page lp-gallery__inner">
        <div className="lp-gallery__head">
          <div className="stack">
            <Words id="t-galeria" className="display d-l" text="Así se baila" />
            <Sr as="p" className="lead" delay={0.2}>Fotos y videos de las noches que ya vivimos.</Sr>
          </div>
          <Sr><LinkButton href="/galeria" variant="ghost" icon="arrow">Ver la galería</LinkButton></Sr>
        </div>
        <Sr kind="rise">
          <GalleryGrid items={shown} label="Adelanto de la galería" extra={<GalleryMoreTile count={items.length - shown.length} />} />
        </Sr>
      </div>
    </section>
  );
}

/* -------------------------------------------------------------------- FAQ */
const FAQ = [
  { q: "¿Necesito cuenta para comprar?", a: "Sí. Con nombre, correo y contraseña creás tu cuenta y confirmás el correo. Así tus entradas quedan guardadas y las encontrás en «Mis entradas» cuando las necesites." },
  { q: "¿Cómo se paga?", a: "Por transferencia a la cuenta de Cachorros. Al reservar te mostramos el alias y el importe exacto, y te guardamos las entradas 30 minutos. Después subís el comprobante (foto o PDF, hasta 5 MB)." },
  { q: "¿Cuánto tarda la verificación?", a: "Mientras revisamos, tu pedido figura «En revisión» y te avisamos por correo. El tiempo de revisión se confirma antes de publicar." },
  { q: "¿Cómo entro al evento?", a: "Mostrás el QR de «Mis entradas» en la puerta. Cada QR se escanea una sola vez. Abrí tus entradas antes de llegar al salón: una vez cargadas, el QR se ve aunque pierdas señal." },
  { q: "¿Se pueden devolver las entradas?", a: "No hay devoluciones: cada entrada corresponde a una fecha determinada. Si tenés un problema con tu compra o con tu pago, escribinos por WhatsApp o Instagram y lo resolvemos." },
  { q: "¿Y si se agota?", a: "La ficha muestra «Agotado». Si se libera algún cupo, lo vas a ver ahí." },
];

export function Faq() {
  return (
    <section className="lp-band lp-band--alt" id="preguntas" aria-labelledby="t-faq">
      <div className="page faq-wrap">
      <div className="stack">
        <Words id="t-faq" className="display d-l" text="Preguntas frecuentes" />
        <Sr as="p" className="lead" delay={0.2}>Lo que más nos preguntan antes de comprar. Si te queda una duda, escribinos por Instagram.</Sr>
      </div>
      <Stagger gap={0.07} className="faq">
        {FAQ.map((f, i) => (
          <Sr inherit key={f.q}>
            <details name="faq" open={i === 0}>
              <summary>{f.q}<span className="faq__icon" aria-hidden="true" /></summary>
              <p>{f.a}</p>
            </details>
          </Sr>
        ))}
      </Stagger>
      <p className="small mute faq-note">Respuestas sujetas a las condiciones definitivas de compra. <Link href="/condiciones">Ver condiciones</Link></p>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------ Cierre / CTA */
export function FinalCta({ event: e, settings, image }: { event: PublicEvent | null; settings: SiteSettings; image: HeroSlide }) {
  return (
    <section className="finale lp-finale" aria-labelledby="t-final">
      <Parallax from={-70} to={70} className="lp-finale__bg">
        <Image className="finale__bg" src={image.src} alt="" fill unoptimized sizes="100vw" />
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
