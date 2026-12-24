"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import type { Sponsor } from "@/lib/sponsors";
import { ExternalLink } from "./external-link";

/** Velocidad constante de la tira (px por segundo): con más sponsors tarda más en dar la vuelta, no va más rápido. */
const SPEED = 40;

/**
 * Tira de sponsors en loop continuo, como la cinta que sigue al héroe. La lista original se repite las veces necesarias para
 * cubrir el ancho de la pantalla (pocos sponsors también pasan sin huecos) y ese tramo se duplica para que la vuelta empalme:
 * la pista avanza la mitad de su ancho y vuelve a empezar sin salto. Solo la primera lista es real; las copias son `aria-hidden`
 * con sus enlaces fuera del Tab (ni el teclado ni el lector de pantalla las ven), pero se pueden clicar: casi todo lo que se
 * ve en pantalla son copias, así que no pueden ser `inert`.
 * Sin botón de pausa (decisión del propietario 2026-12-08, igual que el héroe): se detiene al pasar el puntero. Con el foco del teclado adentro deja de moverse
 * y el logo enfocado se desplaza a la vista (WCAG 2.4.11). Con «reducir movimiento» no se mueve: se recorre deslizando de costado.
 */
export function SponsorsStrip({ sponsors }: { sponsors: Sponsor[] }) {
  const viewport = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const [reps, setReps] = useState(0); // repeticiones por tramo; 0 = quieta (movimiento reducido o sin medir todavía)
  const [manual, setManual] = useState(false);
  const [duration, setDuration] = useState(40);

  useEffect(() => {
    const v = viewport.current, l = list.current;
    if (!v || !l) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    const measure = () => {
      const width = l.getBoundingClientRect().width; // una vuelta de la lista original
      if (reduce.matches || width === 0) { setReps(0); return; }
      const n = Math.max(1, Math.ceil(v.clientWidth / width));
      setReps(n);
      setDuration(Math.max(12, Math.round((width * n) / SPEED)));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(v); ro.observe(l);
    reduce.addEventListener("change", measure);
    return () => { ro.disconnect(); reduce.removeEventListener("change", measure); };
  }, []);

  const loop = reps > 0;
  const copies = loop ? reps * 2 - 1 : 0; // la original + copias = 2 tramos iguales
  return (
    <div className="spn" data-loop={loop || undefined} data-manual={(loop && manual) || undefined}>
      <div ref={viewport} className="spn__viewport"
        // El clic o el toque no toman el foco: si lo tomaran, la tira saltaría a modo manual justo debajo del puntero.
        onMouseDown={(e) => e.preventDefault()}
        onFocus={(e) => { setManual(true); const el = e.target as HTMLElement; requestAnimationFrame(() => el.scrollIntoView({ block: "nearest", inline: "nearest" })); }}
        onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setManual(false); }}>
        <div className="spn__track" style={{ "--spn-dur": `${duration}s` } as CSSProperties}>
          <ul ref={list} className="spn__list" aria-label="Sponsors">
            {sponsors.map((s) => <Cell key={s.id} sponsor={s} />)}
          </ul>
          {Array.from({ length: copies }, (_, i) => (
            // Copias de la vuelta: fuera del árbol de accesibilidad y del Tab, pero clicables.
            <ul key={i} className="spn__list" aria-hidden="true">
              {sponsors.map((s) => <Cell key={s.id} sponsor={s} copy />)}
            </ul>
          ))}
        </div>
      </div>
    </div>
  );
}

function Cell({ sponsor: s, copy }: { sponsor: Sponsor; copy?: boolean }) {
  // Con logo: si el nombre se ve escrito debajo, el logo es decorativo (el enlace ya se llama como el sponsor); si no, el logo
  // habla. Sin logo: el nombre se muestra como marca escrita.
  const body = s.src ? (
    <>
      <span className="spn__logo">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={s.src} alt={s.label ? "" : s.alt} loading="lazy" decoding="async" draggable={false} />
      </span>
      {s.label ? <span className="spn__name">{s.label}</span> : null}
    </>
  ) : <span className="spn__word">{s.label ?? s.alt}</span>;
  return (
    <li className="spn__item">
      {s.url ? <ExternalLink href={s.url} className="spn__cell spn__cell--link" tabIndex={copy ? -1 : undefined}>{body}</ExternalLink> : <div className="spn__cell">{body}</div>}
    </li>
  );
}
