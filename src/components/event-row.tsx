import Link from "next/link";
import type { PublicEvent } from "@/lib/catalog";
import { eventDay, eventMonthShort, eventTime, eventWeekdayShort, formatArs, formatDayMonth } from "@/lib/format";
import { Status } from "./ui";

export function EventStatus({ event }: { event: PublicEvent }) {
  switch (event.saleStatus) {
    case "a_la_venta": return <Status kind="ok">Entradas a la venta</Status>;
    case "proximamente": return <Status kind="wait">{event.salesOpensAt ? `Venta desde el ${formatDayMonth(event.salesOpensAt)}` : "Próximamente"}</Status>;
    case "agotado": return <Status kind="off">Agotado</Status>;
    case "pausada": return <Status kind="wait">Venta pausada</Status>;
    case "cerrada": return <Status kind="off">Venta cerrada</Status>;
    case "cancelado": return <Status kind="no">Cancelado</Status>;
    default: return <Status kind="off">Finalizado</Status>;
  }
}

export function EventRow({ event, level = 2 }: { event: PublicEvent; level?: 2 | 3 }) {
  return <li><EventCard event={event} level={level} /></li>;
}

/** El contenido de una fila de agenda, sin el <li> (para envolverlo en un elemento animado). */
export function EventCard({ event, level = 2 }: { event: PublicEvent; level?: 2 | 3 }) {
  const H = `h${level}` as const;
  const showPrice = event.priceCents !== null && (event.saleStatus === "a_la_venta" || event.saleStatus === "proximamente");
  return (
      <Link href={`/eventos/${event.slug}`} className={`event ${event.saleStatus === "agotado" || event.saleStatus === "cancelado" ? "event--soldout" : ""}`.trim()}>
        <div className="event__date" aria-hidden="true"><b>{eventDay(event.startsAt)}</b><span>{eventMonthShort(event.startsAt)}</span></div>
        <div className="event__body">
          <H>{event.title}</H>
          <div className="event__meta">
            <span>{eventWeekdayShort(event.startsAt)} · {eventTime(event.startsAt)}</span>
            <span>{event.venue}, {event.city}</span>
            {showPrice ? <span className="num">{formatArs(event.priceCents!)}</span> : null}
          </div>
          <EventStatus event={event} />
        </div>
      </Link>
  );
}
