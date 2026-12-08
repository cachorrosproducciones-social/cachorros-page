import Image from "next/image";
import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import type { GalleryItem } from "@/lib/gallery";
import { eventMonthYear } from "@/lib/format";
import { GalleryVideo } from "./gallery-video";

/** Proporción visible acotada: una pieza muy alta o muy ancha no desbalancea las columnas (se recorta apenas, centrada). */
const ratio = (w: number, h: number) => Math.min(1.8, Math.max(0.6, w / h));

/**
 * Grilla estilo Pinterest (columnas de alto libre): cada pieza conserva su proporción, reservada de antemano con `aspect-ratio`
 * (la página no salta al cargar). Fotos y videos conviven; cada pieza lleva su número y, si tiene, la edición a la que pertenece.
 * `extra` es un casillero final opcional (por ejemplo, «Ver la galería» en la portada).
 */
export function GalleryGrid({ items, label, sizes = "(min-width:1200px) 25vw, (min-width:900px) 33vw, 50vw", extra, className = "" }: {
  items: GalleryItem[];
  label: string;
  sizes?: string;
  extra?: ReactNode;
  className?: string;
}) {
  return (
    <ul className={`pin ${className}`.trim()} aria-label={label}>
      {items.map((it, i) => (
        <li key={it.id} className={`pin__item pin__item--${it.kind}`} style={{ aspectRatio: String(ratio(it.width, it.height)) } as CSSProperties}>
          {it.kind === "video" ? (
            <GalleryVideo src={it.src} poster={it.poster} label={it.alt} />
          ) : (
            <Image className="pin__media" src={it.src} alt={it.alt} fill unoptimized sizes={sizes} style={{ objectFit: "cover" }} />
          )}
          <span className="pin__cap">
            <span className="pin__n" aria-hidden="true">{String(i + 1).padStart(2, "0")}</span>
            {it.event ? (
              <span className="pin__ev">
                <b>{it.event.title}</b>
                <span>{eventMonthYear(it.event.startsAt)}</span>
              </span>
            ) : null}
          </span>
        </li>
      ))}
      {extra ? <li className="pin__item pin__item--extra">{extra}</li> : null}
    </ul>
  );
}

/** Casillero final de la portada: lleva a la galería completa. */
export function GalleryMoreTile({ count }: { count: number }) {
  return (
    <Link href="/galeria" className="pin__more">
      <Image src="/brand/huella.png" alt="" width={56} height={51} unoptimized />
      <b className="display d-s">{count > 0 ? `Ver ${count} más` : "Ver la galería"}</b>
      <span className="pin__go">Entrá a la galería <span aria-hidden="true">→</span></span>
    </Link>
  );
}
