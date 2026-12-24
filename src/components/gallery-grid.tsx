import Image from "next/image";
import type { CSSProperties, ReactNode } from "react";
import type { GalleryItem } from "@/lib/gallery";
import { GalleryVideo } from "./gallery-video";

/** Proporción visible acotada: una pieza muy alta o muy ancha no desbalancea las columnas (se recorta apenas, centrada). */
const ratio = (w: number, h: number) => Math.min(1.8, Math.max(0.6, w / h));

/**
 * Grilla estilo Pinterest (columnas de alto libre): cada pieza conserva su proporción, reservada de antemano con `aspect-ratio`
 * (la página no salta al cargar). Fotos y videos conviven; cada pieza lleva su número y el nombre de su carpeta (o de la edición, en las portadas de reemplazo).
 * `extra` es un casillero final opcional.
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
            <Image className="pin__media" src={it.src} alt={it.alt} fill unoptimized sizes={sizes} style={{ objectFit: it.id.startsWith("cover-") ? "contain" : "cover" }} />
          )}
          <span className="pin__cap">
            <span className="pin__n" aria-hidden="true">{String(i + 1).padStart(2, "0")}</span>
            {it.folder ?? it.event?.title ? <span className="pin__ev"><b>{it.folder ?? it.event?.title}</b></span> : null}
          </span>
        </li>
      ))}
      {extra ? <li className="pin__item pin__item--extra">{extra}</li> : null}
    </ul>
  );
}
