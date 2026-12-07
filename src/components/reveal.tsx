"use client";

import * as m from "motion/react-m";
import type { ReactNode } from "react";
import { MotionScope } from "./motion-provider";

const EASE = [0.16, 1, 0.3, 1] as const; // ease-out-expo

/** Entrada escalonada de la portada y la galería. El texto crítico (titular, acciones) no usa Reveal: se ve sin esperar a JS. */
export function Reveal({ children, delay = 0, y = 16, inView = false, className }: { children: ReactNode; delay?: number; y?: number; inView?: boolean; className?: string }) {
  const target = { opacity: 1, y: 0 };
  return (
    <MotionScope>
    <m.div
      className={className}
      initial={{ opacity: 0, y }}
      {...(inView ? { whileInView: target, viewport: { once: true, margin: "-10% 0px" } } : { animate: target })}
      transition={{ duration: 0.7, delay, ease: EASE }}
    >
      {children}
    </m.div>
    </MotionScope>
  );
}
