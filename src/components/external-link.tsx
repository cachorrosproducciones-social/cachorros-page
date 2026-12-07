import type { ComponentProps } from "react";

/**
 * Enlace a otro sitio (Instagram, créditos de fotos, licencias…): siempre en una pestaña nueva para no interrumpir la compra o la lectura,
 * con `noopener noreferrer` (la página nueva no controla a esta ni recibe de dónde vino) y avisándolo a quien usa lector de pantalla.
 * Los enlaces internos usan `next/link`; cualquier URL absoluta hacia afuera debe pasar por acá.
 */
export function ExternalLink({ children, hint = true, ...rest }: Omit<ComponentProps<"a">, "target" | "rel"> & { href: string; hint?: boolean }) {
  return (
    <a {...rest} target="_blank" rel="noopener noreferrer">
      {children}
      {hint ? <span className="sr-only"> (se abre en una pestaña nueva)</span> : null}
    </a>
  );
}
