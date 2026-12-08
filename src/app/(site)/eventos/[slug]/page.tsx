import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { EventStatus } from "@/components/event-row";
import { Icon } from "@/components/icons";
import { LinkButton } from "@/components/ui";
import { getEventBySlug, getEventVenueAddress } from "@/lib/catalog";
import { eventLong, formatArs } from "@/lib/format";

type Props = { params: Promise<{ slug: string }> };

export const dynamic = "force-dynamic";

/** Los metadatos salen del mismo origen que la página: un borrador no existe para `anon`, así que no filtra título alguno. */
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const e = await getEventBySlug((await params).slug);
  return e ? { title: e.title, description: e.summary || undefined } : { title: "Evento no encontrado" };
}

function BuyAction({ slug, status, block }: { slug: string; status: string; block?: boolean }) {
  if (status === "a_la_venta") return <LinkButton href={`/comprar/${slug}`} block={block} variant="hot" large>Sacá tu entrada</LinkButton>;
  const label = status === "agotado" ? "Sin cupo" : status === "cancelado" ? "Cancelado" : status === "pausada" ? "Venta pausada" : status === "finalizado" ? "Finalizado" : "Venta próximamente";
  return <span className={`btn ${block ? "btn--block" : ""}`} aria-disabled="true">{label}</span>;
}

export default async function EventPage({ params }: Props) {
  const { slug } = await params;
  const [e, address] = await Promise.all([getEventBySlug(slug), getEventVenueAddress(slug)]);
  if (!e) notFound();
  const venueLabel = [e.venue, e.city].join(", ");
  const destination = (address ?? venueLabel).split(",").map((part) => part.trim()).filter(Boolean);
  for (const part of [e.city, "Argentina"]) {
    if (!destination.some((value) => value.localeCompare(part, "es", { sensitivity: "base" }) === 0)) destination.push(part);
  }
  const directions = new URL("https://www.google.com/maps/dir/");
  directions.searchParams.set("api", "1");
  directions.searchParams.set("destination", destination.join(", "));
  const selling = e.saleStatus === "a_la_venta";
  return (
    <>
      <div className="page" style={{ paddingBottom: 0 }}>
        <p className="crumbs"><Link href="/eventos"><Icon name="back" width={18} height={18} style={{ verticalAlign: "-3px" }} /> Agenda</Link><span aria-hidden="true">/</span><span>{e.title}</span></p>
      </div>
      <div className="page cols-buy">
        <div className="stack-lg">
          <h1 className="display d-xl">{e.title}</h1>
          <div className="cover" style={{ borderRadius: 24, position: "relative" }}>
            <Image src={e.photo} alt={e.photoAlt} fill priority unoptimized sizes="(min-width:900px) 60vw, 100vw" style={{ objectFit: "cover", objectPosition: e.photoPosition }} />
          </div>
          {e.summary ? <p className="lead">{e.summary}</p> : null}
          <dl className="facts" style={{ margin: 0 }}>
            <div><dt>Cuándo</dt><dd>{eventLong(e.startsAt)}</dd></div>
            <div>
              <dt>Dónde</dt>
              <dd>
                {venueLabel}<br />
                <a href={directions.href} target="_blank" rel="noopener noreferrer">
                  {address && address !== venueLabel ? `${address} · ` : ""}Cómo llegar
                </a>
              </dd>
            </div>
            {e.priceCents !== null ? <div><dt>Entrada</dt><dd className="num">{formatArs(e.priceCents)} · General</dd></div> : null}
            <div><dt>Condiciones</dt><dd>Un QR por entrada. <Link href="/condiciones">Ver condiciones</Link></dd></div>
          </dl>
        </div>

        <aside className="card buy-panel" aria-label="Comprar entradas">
          <EventStatus event={e} />
          {e.priceCents !== null ? <div className="tier"><div><h2 className="h-ui">General · Tanda 1</h2><span className="small mute">Pista y barra</span></div><span className="price">{formatArs(e.priceCents)}</span></div> : null}
          <BuyAction slug={e.slug} status={e.saleStatus} block />
          {selling ? <p className="small mute">Al reservar, te guardamos las entradas 30 minutos para que completes la transferencia.</p> : null}
        </aside>
      </div>
      {e.priceCents !== null ? (
        <div className="cta-bar">
          <div><div className="small mute">Desde</div><div className="price">{formatArs(e.priceCents)}</div></div>
          <BuyAction slug={e.slug} status={e.saleStatus} />
        </div>
      ) : null}
    </>
  );
}
