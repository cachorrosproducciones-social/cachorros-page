import Link from "next/link";
import type { ReactNode } from "react";
import { Icon } from "./icons";
import { StaffSide, type StaffSection } from "./staff-side";

/**
 * Armazón de cada pantalla del panel: navegación lateral + encabezado común (título, para qué sirve, acciones a la derecha)
 * + contenido con un ancho según la tarea. Todas las pantallas arrancan igual y alineadas al mismo borde.
 *  - "narrow": formularios de una columna (contacto, apariencia).
 *  - "normal": listas y tableros.
 *  - "wide":   espacios de trabajo con lista + detalle (pedidos) o dos columnas (editor de evento).
 */
export function StaffPage({
  current, isAdmin = true, pending, title, lead, actions, back, width = "normal", children,
}: {
  current: StaffSection;
  isAdmin?: boolean;
  pending?: number;
  title: ReactNode;
  lead?: ReactNode;
  actions?: ReactNode;
  back?: { href: string; label: string };
  width?: "narrow" | "normal" | "wide";
  children: ReactNode;
}) {
  return (
    <div className="dash">
      <StaffSide current={current} isAdmin={isAdmin} pending={pending} />
      <div className={`sp sp--${width}`}>
        <header className="sp__head">
          <div className="sp__titles">
            {back ? <Link prefetch={false} href={back.href} className="sp__back"><Icon name="back" width={18} height={18} />{back.label}</Link> : null}
            <h1 className="sp__title">{title}</h1>
            {lead ? <p className="sp__lead">{lead}</p> : null}
          </div>
          {actions ? <div className="sp__actions">{actions}</div> : null}
        </header>
        <div className="sp__body">{children}</div>
      </div>
    </div>
  );
}

/** Superficie con encabezado propio dentro de una pantalla del panel (un tema por bloque). */
export function Panel({ title, actions, id, children, tone, className }: { title?: ReactNode; actions?: ReactNode; id?: string; children: ReactNode; tone?: "hot"; className?: string }) {
  const headId = id ? `${id}-t` : undefined;
  return (
    <section className={`pnl${tone ? ` pnl--${tone}` : ""}${className ? ` ${className}` : ""}`} aria-labelledby={title ? headId : undefined} id={id}>
      {title ? (
        <div className="pnl__head">
          <h2 className="pnl__title" id={headId}>{title}</h2>
          {actions ? <div className="pnl__actions">{actions}</div> : null}
        </div>
      ) : null}
      {children}
    </section>
  );
}

export { DateTile, Meter } from "./staff-ui";
