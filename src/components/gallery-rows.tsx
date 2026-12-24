"use client";

import Image from "next/image";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { clampRatio, planRows } from "@/lib/gallery-layout";
import type { GalleryItem } from "@/lib/gallery";
import { GalleryVideo } from "./gallery-video";

const GAP = 12;
/** Altura deseada de fila según el ancho: en celular las filas son más altas respecto del ancho para que las piezas se vean. */
const targetFor = (w: number) => (w < 600 ? w * 0.55 : w * 0.3);

/** Mosaico de la portada: cada pieza conserva su forma (vertical, cuadrada u horizontal) y se reparte en filas del mismo alto. */
export function GalleryRows({ items, label, sizes = "(min-width:900px) 30vw, 60vw" }: { items: GalleryItem[]; label: string; sizes?: string }) {
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(1100);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => { if (e) setWidth(Math.round(e.contentRect.width)); });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const ratios = items.map((it) => clampRatio(it.width, it.height));
  const rows = planRows(ratios, width, targetFor(width), GAP);
  return (
    <div ref={box} className="jr-wrap" role="list" aria-label={label}>
      {rows.map((row, k) => (
        <div key={k} className="jr" role="presentation" style={{ gap: GAP }}>
          {row.items.map((i) => {
            const it = items[i]!, r = ratios[i]!;
            const style: CSSProperties = row.stretch ? { flex: `${r} 1 0`, aspectRatio: String(r) } : { flex: "0 0 auto", height: row.height, aspectRatio: String(r) };
            return (
              <div key={it.id} role="listitem" className={`pin__item pin__item--${it.kind}`} style={style}>
                {it.kind === "video" ? (
                  <GalleryVideo src={it.src} poster={it.poster} label={it.alt} />
                ) : (
                  <Image className="pin__media" src={it.src} alt={it.alt} fill unoptimized sizes={sizes} style={{ objectFit: it.id.startsWith("cover-") ? "contain" : "cover" }} />
                )}
                <span className="pin__cap">
                  <span className="pin__n" aria-hidden="true">{String(i + 1).padStart(2, "0")}</span>
                  {it.folder ?? it.event?.title ? <span className="pin__ev"><b>{it.folder ?? it.event?.title}</b></span> : null}
                </span>
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
}
