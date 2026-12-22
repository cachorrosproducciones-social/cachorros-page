import Link from "next/link";
import { Brand } from "./brand";
import { Icon, type IconName } from "./icons";
import { StaffMenu } from "./staff-menu";

export type StaffSection =
  | "pedidos" | "eventos" | "puerta"
  | "usuarios" | "contacto" | "portada" | "sponsors" | "drive";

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
    { key: "portada", href: "/admin/sitio/portada", label: "Portada y apariencia", icon: "palette" },
    { key: "sponsors", href: "/admin/sponsors", label: "Sponsors", icon: "badge" },
    { key: "drive", href: "/admin/drive", label: "Archivos en Drive", icon: "folder" },
  ],
};

/**
 * Navegación de la administración (no hay barra superior). En escritorio es un panel lateral fijo que entra completo sin desplazarse (la altura
 * de cada opción se ajusta al alto de la ventana); solo se mueve el contenido de la derecha. En el teléfono queda arriba el logo con un botón
 * «Menú» que abre un cajón con las mismas opciones. De arriba abajo: logo y rol → grupos (Administración: Eventos, Pedidos, Puerta y Usuarios;
 * y Sitio web; quien solo concilia pagos ve «Pagos») → «Ver el sitio» → «Cerrar sesión», siempre al final.
 * Sin precarga (`prefetch={false}`): precargar una pantalla del panel correría la sesión y la base. La respuesta al clic la da `NavFeedback` (barra, enlace marcado y contenido atenuado) sin tocar al servidor.
 * La pantalla actual se reconoce por forma y peso, no solo por color (fondo teñido, trazo del acento, flecha, aria-current).
 */
export function StaffSide({ current, isAdmin, pending }: { current: StaffSection; isAdmin: boolean; pending?: number }) {
  const groups = isAdmin ? [ADMINISTRATION, SITE] : [PAYMENTS];
  /** Las mismas opciones se dibujan en el panel y en el cajón; solo una de las dos copias es visible según el ancho. */
  const options = (prefix: string) => (
    <>
      <nav className="side__nav" aria-label="Panel de administración">
        {groups.map((g) => (
          <div key={g.id} className="side__group" role="group" aria-labelledby={`${prefix}-${g.id}`}>
            <h2 id={`${prefix}-${g.id}`} className="side__h">{g.title}</h2>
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
    </>
  );
  return (
    <aside className="side" aria-label="Barra lateral del panel">
      <div className="side__brand">
        <Brand href="/admin" prefetch={false} />
        <span className="side__role">{isAdmin ? "Administración" : "Pagos"}</span>
      </div>
      {options("side")}
      <StaffMenu pending={pending}>{options("menu")}</StaffMenu>
    </aside>
  );
}
