"use client";

import { LazyMotion, MotionConfig, domAnimation } from "motion/react";
import type { ReactNode } from "react";

/**
 * Ámbito de animación. Solo lo montan las piezas que animan (portada, galería, compra): las demás pantallas no cargan Motion.
 * LazyMotion trae únicamente las funciones de animación DOM (con `strict` se usan componentes `m`).
 * Con prefers-reduced-motion se anulan las transformaciones y queda solo el fundido (reducedMotion="user").
 */
export function MotionScope({ children }: { children: ReactNode }) {
  return (
    <LazyMotion features={domAnimation} strict>
      <MotionConfig reducedMotion="user">{children}</MotionConfig>
    </LazyMotion>
  );
}
