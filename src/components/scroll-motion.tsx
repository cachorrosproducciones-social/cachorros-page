"use client";

import { useReducedMotion, useScroll, useTransform, type Variants } from "motion/react";
import * as m from "motion/react-m";
import { createElement, useRef, type ComponentProps, type CSSProperties, type ReactNode } from "react";

/**
 * Animaciones de scroll de la portada, con Motion (todas las piezas viven dentro de un MotionScope, ver page.tsx).
 * Un gesto por tipo de elemento, nunca el mismo fundido en todo:
 *   Words    → los titulares entran palabra por palabra, cada una sube desde detrás de su línea.
 *   Sr       → «rise» sube y aparece · «zoom» la foto se acerca · «stamp» el sello de fecha cae girando.
 *   Stagger  → un grupo (talones de la entrada, fechas, preguntas, galería) entra en cadena; los hijos usan <Sr inherit>.
 *   Parallax → el elemento se desplaza más lento o más rápido que el scroll (números calados, foto del cierre).
 *   ScrollX  → la cinta del conteo se corre de costado mientras se baja.
 * Solo transform y opacity (lo barato de componer). Con «reducir movimiento» Motion anula las transformaciones
 * (MotionConfig reducedMotion="user") y acá además se apagan los desplazamientos ligados al scroll.
 */

const EASE = [0.16, 1, 0.3, 1] as const;
const VIEW = { once: true, amount: 0.2, margin: "0px 0px -8% 0px" } as const;

type Kind = "rise" | "zoom" | "stamp" | "stub";
const KINDS: Record<Kind, Variants> = {
  rise: { hidden: { opacity: 0, y: 44 }, show: { opacity: 1, y: 0, transition: { duration: 0.9, ease: EASE } } },
  zoom: { hidden: { opacity: 0, y: 56, scale: 0.9 }, show: { opacity: 1, y: 0, scale: 1, transition: { duration: 1.1, ease: EASE } } },
  stamp: { hidden: { opacity: 0, scale: 0.4, rotate: -24 }, show: { opacity: 1, scale: 1, rotate: 0, transition: { type: "spring", stiffness: 260, damping: 16, delay: 0.35 } } },
  stub: { hidden: { opacity: 0, y: 36, rotate: -2.5 }, show: { opacity: 1, y: 0, rotate: 0, transition: { duration: 0.8, ease: EASE } } },
};

type Tag = "div" | "li" | "p" | "span" | "ul" | "ol";
/** Etiquetas animables, fijas a nivel de módulo; se renderizan con createElement para elegir la etiqueta sin crear componentes. */
const TAGS: Record<Tag, typeof m.div> = { div: m.div, li: m.li as unknown as typeof m.div, p: m.p as unknown as typeof m.div, span: m.span as unknown as typeof m.div, ul: m.ul as unknown as typeof m.div, ol: m.ol as unknown as typeof m.div };
const el = (as: Tag, props: ComponentProps<typeof m.div>, children?: ReactNode) => createElement(TAGS[as], props, children);

/** Un elemento que entra al aparecer en pantalla. Con `inherit` toma el disparo de su <Stagger> (entra en cadena). */
export function Sr({ kind = "rise", as = "div", delay = 0, inherit, className, style, children }: {
  kind?: Kind; as?: Tag; delay?: number; inherit?: boolean; className?: string; style?: CSSProperties; children?: ReactNode;
}) {
  const variants = delay ? withDelay(KINDS[kind], delay) : KINDS[kind];
  return inherit
    ? el(as, { className, style, variants }, children)
    : el(as, { className, style, variants, initial: "hidden", whileInView: "show", viewport: VIEW }, children);
}

function withDelay(v: Variants, delay: number): Variants {
  const show = v.show as { transition?: object };
  return { ...v, show: { ...show, transition: { ...show.transition, delay } } };
}

/** Contenedor que dispara a sus hijos <Sr inherit> en cadena cuando entra en pantalla. */
export function Stagger({ as = "div", gap = 0.09, delay = 0, className, style, children }: { as?: Tag; gap?: number; delay?: number; className?: string; style?: CSSProperties; children: ReactNode }) {
  return el(as, { className, style, initial: "hidden", whileInView: "show", viewport: VIEW, variants: { hidden: {}, show: { transition: { staggerChildren: gap, delayChildren: delay } } } }, children);
}

/** Titular que entra palabra por palabra. El texto completo queda en el encabezado (lectores de pantalla leen la frase). */
export function Words({ text, as = "h2", id, className, before, delay = 0 }: { text: string; as?: "h2" | "p"; id?: string; className?: string; before?: ReactNode; delay?: number }) {
  const words = text.split(/\s+/).filter(Boolean);
  return (
    <Heading as={as} id={id} className={className} delay={delay}>
      {before}
      {words.map((w, i) => (
        <span key={i}>
          <span className="wmask">
            <m.span className="wmask__w" variants={{ hidden: { y: "110%", rotate: 4 }, show: { y: "0%", rotate: 0, transition: { duration: 0.85, ease: EASE } } }}>{w}</m.span>
          </span>
          {i < words.length - 1 ? " " : null}
        </span>
      ))}
    </Heading>
  );
}

const headingVariants = (delay: number): Variants => ({ hidden: {}, show: { transition: { staggerChildren: 0.07, delayChildren: delay } } });
function Heading({ as, id, className, delay, children }: { as: "h2" | "p"; id?: string; className?: string; delay: number; children: ReactNode }) {
  const props = { id, className, initial: "hidden", whileInView: "show", viewport: VIEW, variants: headingVariants(delay) } as const;
  return as === "h2" ? <m.h2 {...props}>{children}</m.h2> : <m.p {...props}>{children}</m.p>;
}

/** Se desplaza en vertical a otra velocidad que el scroll mientras cruza la pantalla (de `from` a `to` px). */
export function Parallax({ from = -60, to = 60, as = "div", className, style, children }: { from?: number; to?: number; as?: "div" | "span"; className?: string; style?: CSSProperties; children?: ReactNode }) {
  const ref = useRef<HTMLElement>(null);
  const reduced = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "end start"] });
  const y = useTransform(scrollYProgress, [0, 1], reduced ? [0, 0] : [from, to]);
  return as === "span"
    ? <m.span ref={ref as React.RefObject<HTMLSpanElement>} className={className} style={{ ...style, y }}>{children}</m.span>
    : <m.div ref={ref as React.RefObject<HTMLDivElement>} className={className} style={{ ...style, y }}>{children}</m.div>;
}

/** Se corre de costado mientras se baja (la cinta del conteo). `rotate` se pasa acá porque Motion maneja el transform completo. */
export function ScrollX({ from = "6%", to = "-6%", rotate = 0, className, children }: { from?: string; to?: string; rotate?: number; className?: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "end start"] });
  const x = useTransform(scrollYProgress, [0, 1], reduced ? ["0%", "0%"] : [from, to]);
  return <m.div ref={ref} className={className} style={{ x, rotate }}>{children}</m.div>;
}
