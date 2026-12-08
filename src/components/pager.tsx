import Link from "next/link";
import { PAGE_SIZE } from "@/lib/paging";

/**
 * Pie de paginación de las listas del panel (se arma con enlaces: cada página es una dirección propia que pide al servidor
 * solo sus 15 filas). No se dibuja si todo entra en una página. `href(n)` devuelve la dirección de la página n.
 */
export function Pager({ page, total, href, label = "Páginas", noun = "resultados" }: { page: number; total: number; href: (n: number) => string; label?: string; noun?: string }) {
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  if (pages <= 1) return null;
  const from = (page - 1) * PAGE_SIZE + 1;
  const to = Math.min(total, page * PAGE_SIZE);
  return (
    <nav className="listfoot" aria-label={label}>
      <span>Página {page} de {pages} <span className="mute">· {from}–{to} de {total} {noun}</span></span>
      <span className="tools">
        {page > 1 ? <Link prefetch={false} className="btn btn--ghost btn--sm" href={href(page - 1)}>Anterior</Link> : <span className="btn btn--ghost btn--sm" aria-disabled="true">Anterior</span>}
        {page < pages ? <Link prefetch={false} className="btn btn--ghost btn--sm" href={href(page + 1)}>Siguiente</Link> : <span className="btn btn--ghost btn--sm" aria-disabled="true">Siguiente</span>}
      </span>
    </nav>
  );
}
