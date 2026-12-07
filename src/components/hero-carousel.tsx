"use client";

import { useReducedMotion, useScroll, useTransform } from "motion/react";
import * as m from "motion/react-m";
import Image from "next/image";
import { useEffect, useRef, useState, useSyncExternalStore, type CSSProperties, type ReactNode } from "react";
import type { HeroSlide } from "@/lib/site-settings";
import { Icon } from "./icons";

/** Cuánto queda cada foto en pantalla. El avance lo marca el fin de la animación del segmento activo: barra y foto nunca se desfasan. */
const SLIDE_MS = 6500;

const REDUCED = "(prefers-reduced-motion: reduce)";
const subscribeReduced = (cb: () => void) => { const mq = window.matchMedia(REDUCED); mq.addEventListener("change", cb); return () => mq.removeEventListener("change", cb); };
const subscribeVisibility = (cb: () => void) => { document.addEventListener("visibilitychange", cb); return () => document.removeEventListener("visibilitychange", cb); };

/**
 * Héroe de la portada: hasta 3 fotos (las carga el panel) que se alternan solas con un fundido y un zoom lento,
 * como luces de pista que cambian. Arriba, segmentos de progreso como los de una historia de Instagram (de ahí llega la gente);
 * cada uno lleva a su foto. Accesible: botón de pausa (WCAG 2.2.2), se detiene mientras el foco está dentro del héroe
 * y con «reducir movimiento» arranca en pausa y sin zoom. El texto y las acciones (children) se ven sin esperar a JS.
 */
export function HeroCarousel({ slides, children, labelledBy }: { slides: HeroSlide[]; children: ReactNode; labelledBy: string }) {
  const [active, setActive] = useState(0);
  // null = la persona todavía no eligió: con «reducir movimiento» el carrusel arranca quieto y decide ella si lo reproduce.
  const [userChoice, setUserChoice] = useState<boolean | null>(null);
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

  const userPaused = userChoice ?? reduced;
  const setUserPaused = (fn: (p: boolean) => boolean) => setUserChoice(fn(userPaused));
  const paused = userPaused || focusPaused || hidden;
  const go = (i: number) => { const n = (i + slides.length) % slides.length; setActive(n); setReached((r) => Math.max(r, n)); };
  const mounted = (i: number) => i <= Math.max(reached, active + 1);

  return (
    <section
      ref={root}
      className="lp-hero"
      aria-labelledby={labelledBy}
      data-offscreen={offscreen || undefined}
      data-paused={paused || undefined}
      onFocus={(e) => { if (e.target.closest(".lp-hero__copy, .lp-hero__nav")) setFocusPaused(true); }}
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
        <div className="lp-hero__lights" aria-hidden="true"><span /><span /></div>
      </m.div>

      <m.div className="lp-hero__fg" style={{ y: fgY, opacity: fgOpacity }}>{children}</m.div>

      {many ? (
        <div className="lp-hero__nav">
          <ol className="lp-hero__bars">
            {slides.map((s, i) => (
              <li key={s.position}>
                <button
                  type="button"
                  className="lp-hero__bar"
                  data-state={i < active ? "done" : i === active ? "now" : undefined}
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
          <button type="button" className="lp-hero__pause" onClick={() => setUserPaused((p) => !p)} aria-pressed={userPaused} aria-label={userPaused ? "Reproducir las fotos" : "Pausar las fotos"}>
            <Icon name={userPaused ? "play" : "pause"} width={18} height={18} />
          </button>
        </div>
      ) : null}
    </section>
  );
}
