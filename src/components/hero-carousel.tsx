"use client";

import { useReducedMotion, useScroll, useTransform } from "motion/react";
import * as m from "motion/react-m";
import Image from "next/image";
import { useEffect, useRef, useState, useSyncExternalStore, type CSSProperties, type ReactNode } from "react";
import type { HeroSlide } from "@/lib/site-settings";

/** Cuánto queda cada foto en pantalla. El avance lo marca el fin de la animación del segmento activo: barra y foto nunca se desfasan. */
const SLIDE_MS = 6500;

const REDUCED = "(prefers-reduced-motion: reduce)";
const subscribeReduced = (cb: () => void) => { const mq = window.matchMedia(REDUCED); mq.addEventListener("change", cb); return () => mq.removeEventListener("change", cb); };
const subscribeVisibility = (cb: () => void) => { document.addEventListener("visibilitychange", cb); return () => document.removeEventListener("visibilitychange", cb); };

/**
 * Héroe de la portada: hasta 3 fotos (las carga el panel) que se alternan solas en un loop continuo, con un fundido y un
 * zoom lento, como luces de pista que cambian. Sin botón de pausa (decisión del propietario): abajo, un indicador chico y
 * sutil (una píldora por foto; la activa se llena con el tiempo que le queda) que también lleva a cada foto.
 * Se detiene solo: mientras el foco del teclado está en el texto o el indicador, con la pestaña oculta o el héroe fuera de
 * pantalla, y con «reducir movimiento» no avanza solo (se cambia de foto desde el indicador, sin zoom).
 * El texto y las acciones (children) se ven sin esperar a JS.
 */
export function HeroCarousel({ slides, children, footer, labelledBy }: {
  slides: HeroSlide[]; children: ReactNode; labelledBy: string;
  /** Lo que va al pie del héroe, debajo del indicador de fotos (la barra de la próxima fecha). */
  footer?: ReactNode;
}) {
  const [active, setActive] = useState(0);
  const [focusPaused, setFocusPaused] = useState(false);
  const reduced = useSyncExternalStore(subscribeReduced, () => window.matchMedia(REDUCED).matches, () => false);
  // Pestaña en segundo plano: no avanza (al volver retoma donde quedó).
  const hidden = useSyncExternalStore(subscribeVisibility, () => document.visibilityState === "hidden", () => false);
  const many = slides.length > 1;
  // Fuera de pantalla (ya se bajó a leer): todo el héroe se congela, sin trabajo de render ni avance.
  const root = useRef<HTMLElement>(null);
  const [offscreen, setOffscreen] = useState(false);
  useEffect(() => {
    const el = root.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(([entry]) => setOffscreen(!entry!.isIntersecting));
    io.observe(el);
    return () => io.disconnect();
  }, []);
  // Al bajar, el héroe se aleja: el texto sube y se apaga, las fotos quedan atrás (parallax). Solo transform y opacity.
  const still = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: root, offset: ["start start", "end start"] });
  const fgY = useTransform(scrollYProgress, [0.2, 1], still ? [0, 0] : [0, -90]);
  const fgOpacity = useTransform(scrollYProgress, [0.3, 0.95], [1, 0.15]);
  const stageY = useTransform(scrollYProgress, [0, 1], still ? ["0%", "0%"] : ["0%", "26%"]);
  // Solo se cargan la foto actual y la siguiente; las demás, cuando les llega el turno.
  const [reached, setReached] = useState(0);

  const paused = reduced || focusPaused || hidden;
  const go = (i: number) => { const n = (i + slides.length) % slides.length; setActive(n); setReached((r) => Math.max(r, n)); };
  const mounted = (i: number) => i <= Math.max(reached, active + 1);

  return (
    <section
      ref={root}
      className="lp-hero"
      aria-labelledby={labelledBy}
      data-offscreen={offscreen || undefined}
      data-paused={paused || undefined}
      // Solo el foco de TECLADO detiene el loop (quien tabula para leer o elegir); un clic con el mouse en el indicador no lo frena.
      onFocus={(e) => { if (e.target.closest(".lp-hero__copy, .lp-hero__dots") && e.target.matches(":focus-visible")) setFocusPaused(true); }}
      onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setFocusPaused(false); }}
    >
      <m.div style={{ y: stageY }} className="lp-hero__stage" aria-roledescription={many ? "carrusel" : undefined} aria-label={many ? "Fotos de la pista" : undefined}>
        {slides.map((s, i) => (
          <div
            key={s.position}
            className="lp-hero__slide"
            data-active={i === active || undefined}
            aria-hidden={i !== active}
            role={many ? "group" : undefined}
            aria-roledescription={many ? "foto" : undefined}
            aria-label={many ? `${i + 1} de ${slides.length}` : undefined}
          >
            {mounted(i) ? <Image src={s.src} alt={s.alt} fill priority={i === 0} loading={i === 0 ? undefined : "eager"} unoptimized sizes="100vw" /> : null}
          </div>
        ))}
      </m.div>

      <m.div className="lp-hero__fg" style={{ y: fgY, opacity: fgOpacity }}>
        {children}
        {many ? (
          <ol className="lp-hero__dots" aria-label="Fotos de la portada">
            {slides.map((sl, i) => (
              <li key={sl.position}>
                <button
                  type="button"
                  className="lp-hero__dot"
                  data-state={i === active ? "now" : undefined}
                  aria-current={i === active || undefined}
                  aria-label={`Ver la foto ${i + 1} de ${slides.length}`}
                  onClick={() => go(i)}
                >
                  <span
                    className="lp-hero__fill"
                    style={{ "--slide-ms": `${SLIDE_MS}ms` } as CSSProperties}
                    onAnimationEnd={i === active ? () => go(active + 1) : undefined}
                  />
                </button>
              </li>
            ))}
          </ol>
        ) : null}
          {footer}
      </m.div>

    </section>
  );
}
