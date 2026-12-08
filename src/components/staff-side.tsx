import Link from "next/link";
import { Brand } from "./brand";
import { Icon, type IconName } from "./icons";
import { SideScroll } from "./side-scroll";

export type StaffSection =
  | "pedidos" | "eventos" | "puerta"
  | "usuarios" | "contacto" | "portada" | "galeria" | "sponsors" | "apariencia" | "drive";

interface Item { key: StaffSection; href: string; label: string; icon: IconName }
interface Group { id: string; title: string; items: Item[] }

const PEDIDOS: Item = { key: "pedidos", href: "/admin", label: "Pedidos", icon: "receipt" };
/** Quien solo concilia pagos (rol «payments») ve únicamente Pedidos. */
const PAYMENTS: Group = { id: "pagos", title: "Pagos", items: [PEDIDOS] };
const ADMINISTRATION: Group = {
  id: "administracion", title: "Administración",
  items: [
    { key: "eventos", href: "/admin/eventos", label: "Eventos", icon: "cal" },
    PEDIDOS,
    { key: "puerta", href: "/admin/puerta", label: "Puerta", icon: "scan" },
    { key: "usuarios", href: "/admin/usuarios", label: "Usuarios", icon: "users" },
  ],
};
const SITE: Group = {
  id: "sitio", title: "Sitio web",
  items: [
    { key: "contacto", href: "/admin/sitio", label: "Contacto y redes", icon: "chat" },
    { key: "portada", href: "/admin/sitio/portada", label: "Portada", icon: "layout" },
    { key: "galeria", href: "/admin/galeria", label: "Galería", icon: "image" },
    { key: "sponsors", href: "/admin/sponsors", label: "Sponsors", icon: "badge" },
    { key: "apariencia", href: "/admin/sitio/apariencia", label: "Apariencia", icon: "palette" },
    { key: "drive", href: "/admin/drive", label: "Archivos en Drive", icon: "folder" },
  ],
};

/**
 * Panel lateral de la administración: ES la única navegación del panel (no hay barra superior; el contenido ocupa todo el alto).
 * Queda fijo en la pantalla y entra completo sin desplazarse (la altura de cada opción se ajusta al alto de la ventana); solo se mueve
 * el contenido de la derecha. De arriba abajo: logo de Cachorros y rol → grupos (Administración: Eventos, Pedidos, Puerta y Usuarios; y Sitio web; quien solo concilia pagos ve «Pagos») → «Ver el sitio» → «Cerrar sesión».
 * La pantalla actual se reconoce por forma y peso, no solo por color (fondo teñido, trazo del acento, flecha, aria-current).
 * En el teléfono pasa a una barra: logo y «Cerrar sesión» arriba y las secciones en una fila desplazable que se centra en la actual.
 */
export function StaffSide({ current, isAdmin, pending }: { current: StaffSection; isAdmin: boolean; pending?: number }) {
  const groups = isAdmin ? [ADMINISTRATION, SITE] : [PAYMENTS];
  return (
    <aside className="side" aria-label="Barra lateral del panel">
      <div className="side__brand">
        <Brand href="/admin" prefetch={false} />
        <span className="side__role">{isAdmin ? "Administración" : "Pagos"}</span>
      </div>
      <nav className="side__nav" aria-label="Panel de administración">
        {groups.map((g) => (
          <div key={g.id} className="side__group" role="group" aria-labelledby={`side-${g.id}`}>
            <h2 id={`side-${g.id}`} className="side__h">{g.title}</h2>
            <ul>
              {g.items.map((it) => (
                <li key={it.key}>
                  <Link href={it.href} prefetch={false} aria-current={current === it.key ? "page" : undefined}>
                    <Icon name={it.icon} />
                    <span className="side__label">{it.label}</span>
                    {it.key === "pedidos" && pending ? <span className="side__badge" aria-label={`${pending} para revisar`}>{pending}</span> : null}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>
      <div className="side__foot">
        <a href="/" target="_blank" rel="noopener noreferrer" className="side__site">
          <Icon name="ext" />
          <span className="side__label">Ver el sitio</span>
          <span className="sr-only"> (se abre en una pestaña nueva)</span>
        </a>
        <form action="/admin/salir" method="post">
          <input type="hidden" name="next" value="/admin/ingresar" />
          <button type="submit" className="side__logout">
            <Icon name="out" />
            <span className="side__label">Cerrar sesión</span>
          </button>
        </form>
      </div>
      <SideScroll />
    </aside>
  );
}
