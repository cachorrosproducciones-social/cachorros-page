"use client";

import Link from "next/link";
import { Icon } from "./icons";
import { useEffect, useRef, useState } from "react";

export interface FilterValues { seccion: string; q: string; evento: string; estado: string; desde: string; hasta: string; orden: string }
export interface Preset { label: string; href: string; active: boolean }

/**
 * Búsqueda y filtros de Pedidos. Todo vive en la dirección (GET): se puede recargar, compartir y volver atrás.
 * Comodidades: se filtra solo al elegir (sin botón), la búsqueda espera a que dejes de escribir, la tecla «/» salta al buscador,
 * atajos de fecha (hoy, 7 días, este mes) y «Limpiar filtros». Sin JavaScript sigue funcionando con el botón «Buscar».
 */
export function OrdersFilters({ values, events, statuses, presets, clearHref, dirty, expanded = false }: {
  /** En el teléfono, si el panel de filtros quedó abierto (viaja en la dirección como filtros=1 y sobrevive a cada recarga). */
  expanded?: boolean;
  values: FilterValues; events: { id: string; title: string }[]; statuses: { value: string; label: string }[]; presets: Preset[]; clearHref: string; dirty: boolean;
}) {
  const form = useRef<HTMLFormElement>(null);
  const search = useRef<HTMLInputElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const t = e.target as HTMLElement | null;
      if (e.key === "/" && !e.ctrlKey && !e.metaKey && t && !/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) && !t.isContentEditable) { e.preventDefault(); search.current?.focus(); search.current?.select(); }
    }
    window.addEventListener("keydown", onKey);
    return () => { window.removeEventListener("keydown", onKey); if (timer.current) clearTimeout(timer.current); };
  }, []);

  // En el teléfono los filtros se pliegan detrás de un botón para que la lista se vea primero; se abren solos si hay alguno activo.
  const active = [values.evento, values.estado, values.desde, values.hasta, values.orden].filter(Boolean).length;
  const [more, setMore] = useState(expanded || active > 0);

  const submit = () => form.current?.requestSubmit();
  const onSelect = () => submit();
  const onType = () => { if (timer.current) clearTimeout(timer.current); timer.current = setTimeout(submit, 450); };

  return (
    <form ref={form} method="get" role="search" aria-label="Buscar y filtrar pedidos" className="ofilters">
      <input type="hidden" name="seccion" value={values.seccion} />
      {more ? <input type="hidden" name="filtros" value="1" /> : null}
      <div className="field ofilters__q">
        <label htmlFor="of-q">Buscar</label>
        <input ref={search} id="of-q" name="q" type="search" className="input" defaultValue={values.q} maxLength={80} autoComplete="off" spellCheck={false}
          placeholder="Nombre, correo, N.º de pedido, operación o importe" aria-keyshortcuts="/" onChange={onType} />
      </div>
      <button type="button" className="ofilters__toggle btn btn--ghost btn--sm" aria-expanded={more} aria-controls="of-more" onClick={() => setMore((m) => !m)}>
        <Icon name="grid" />{more ? "Ocultar filtros" : "Filtros"}{active ? <span className="tabs__n" aria-label={`${active} activos`}>{active}</span> : null}
      </button>
      <div id="of-more" className="ofilters__more" data-open={more || undefined}>
      <div className="field ofilters__wide">
        <label htmlFor="of-ev">Evento</label>
        <select id="of-ev" name="evento" className="input" defaultValue={values.evento} onChange={onSelect}>
          <option value="">Todos</option>
          {events.map((e) => <option key={e.id} value={e.id}>{e.title}</option>)}
        </select>
      </div>
      {statuses.length > 1 ? (
        <div className="field ofilters__wide">
          <label htmlFor="of-st">Estado</label>
          <select id="of-st" name="estado" className="input" defaultValue={values.estado} onChange={onSelect}>
            {statuses.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
          </select>
        </div>
      ) : null}
      <div className="field">
        <label htmlFor="of-d">{values.seccion === "confirmados" ? "Confirmado desde" : "Creado desde"}</label>
        <input id="of-d" name="desde" type="date" className="input" defaultValue={values.desde} onChange={onSelect} />
      </div>
      <div className="field">
        <label htmlFor="of-h">Hasta</label>
        <input id="of-h" name="hasta" type="date" className="input" defaultValue={values.hasta} onChange={onSelect} />
      </div>
      <div className="field ofilters__wide">
        <label htmlFor="of-o">Orden</label>
        <select id="of-o" name="orden" className="input" defaultValue={values.orden} onChange={onSelect}>
          <option value="">{values.seccion === "pendientes" ? "Más antiguos primero" : "Más recientes primero"}</option>
          <option value={values.seccion === "pendientes" ? "recientes" : "antiguos"}>{values.seccion === "pendientes" ? "Más recientes primero" : "Más antiguos primero"}</option>
          <option value="importe_desc">Mayor importe</option>
          <option value="importe_asc">Menor importe</option>
        </select>
      </div>
      </div>
      <div className="ofilters__actions">
        <button type="submit" className="btn btn--sm">Buscar</button>
        {presets.map((p) => <Link prefetch={false} key={p.label} href={p.href} className="chip" aria-current={p.active ? "true" : undefined}>{p.label}</Link>)}
        {dirty ? <Link prefetch={false} href={clearHref} className="link">Limpiar filtros</Link> : null}
      </div>
    </form>
  );
}
