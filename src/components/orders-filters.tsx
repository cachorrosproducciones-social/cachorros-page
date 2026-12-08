"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition, type FormEvent } from "react";
import { Icon } from "./icons";

export type Range = "" | "hoy" | "7d" | "mes" | "fechas";
export interface FilterValues { seccion: string; q: string; evento: string; estado: string; rango: Range; desde: string; hasta: string; orden: string }

const RANGES: { value: Range; label: string }[] = [
  { value: "", label: "Cualquier fecha" },
  { value: "hoy", label: "Hoy" },
  { value: "7d", label: "Últimos 7 días" },
  { value: "mes", label: "Este mes" },
  { value: "fechas", label: "Elegir fechas" },
];
const DATE = /^\d{4}-\d{2}-\d{2}$/;

/** Arma la dirección de Pedidos con los filtros dados (solo lo que tiene valor). */
function urlOf(v: FilterValues, open: boolean) {
  const usp = new URLSearchParams();
  if (v.seccion === "confirmados") usp.set("seccion", "confirmados");
  if (v.q.trim()) usp.set("q", v.q.trim());
  if (v.evento) usp.set("evento", v.evento);
  if (v.estado) usp.set("estado", v.estado);
  if (v.rango && v.rango !== "fechas") usp.set("rango", v.rango);
  if (v.rango === "fechas") { if (v.desde) usp.set("desde", v.desde); if (v.hasta) usp.set("hasta", v.hasta); }
  if (v.orden) usp.set("orden", v.orden);
  if (open) usp.set("filtros", "1");
  const s = usp.toString();
  return s ? `/admin?${s}` : "/admin";
}

/**
 * Búsqueda y filtros de Pedidos. Todo vive en la dirección: se puede recargar, compartir y volver atrás.
 * - Buscar: botón visible (o Enter); además filtra solo cuando dejás de escribir. La tecla «/» salta al buscador.
 * - Evento, estado y orden se aplican al elegir. El período es UNA opción a la vez (cualquier fecha, hoy, 7 días, este mes o
 *   elegir fechas); las fechas propias se aplican con «Aplicar fechas», nunca mientras se escriben (un año a medio tipear filtraba mal).
 * - Lo que está activo se ve como etiquetas con «×» para quitar cada filtro, y «Limpiar filtros» los quita todos.
 * Los campos siguen a la dirección: al navegar (atrás, atajos, limpiar) muestran siempre lo que de verdad está filtrando.
 * Sin JavaScript, el formulario sigue funcionando por GET.
 */
export function OrdersFilters({ values, events, statuses, orders, chips, clearHref, dirty, expanded = false }: {
  values: FilterValues;
  events: { id: string; title: string }[];
  statuses: { value: string; label: string }[];
  orders: { value: string; label: string }[];
  /** Filtros activos ya traducidos a texto, con la dirección que quita cada uno. */
  chips: { label: string; href: string }[];
  clearHref: string;
  dirty: boolean;
  /** En el teléfono, si el panel de filtros quedó abierto (viaja como filtros=1). */
  expanded?: boolean;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const search = useRef<HTMLInputElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [v, setV] = useState(values);
  const active = [values.evento, values.estado, values.rango, values.orden].filter(Boolean).length;
  const [more, setMore] = useState(expanded || active > 0);
  const [dateError, setDateError] = useState<string | null>(null);
  const latest = useRef(v);
  useEffect(() => { latest.current = v; });

  // La dirección manda: si cambió por fuera (atajo, atrás, limpiar), los campos se ponen al día. El texto que se está
  // escribiendo no se pisa.
  const key = JSON.stringify(values);
  const [seen, setSeen] = useState(key);
  if (seen !== key) {
    setSeen(key);
    setV((cur) => ({ ...values, q: document.activeElement === search.current ? cur.q : values.q }));
    setDateError(null);
  }

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const t = e.target as HTMLElement | null;
      if (e.key === "/" && !e.ctrlKey && !e.metaKey && t && !/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) && !t.isContentEditable) { e.preventDefault(); search.current?.focus(); search.current?.select(); }
    }
    window.addEventListener("keydown", onKey);
    return () => { window.removeEventListener("keydown", onKey); if (timer.current) clearTimeout(timer.current); };
  }, []);

  const go = (next: FilterValues) => {
    if (timer.current) clearTimeout(timer.current);
    setV(next);
    start(() => router.push(urlOf(next, more), { scroll: false }));
  };
  const set = <K extends keyof FilterValues>(k: K, val: FilterValues[K]) => go({ ...v, [k]: val });

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (v.rango === "fechas") {
      const bad = (v.desde && !DATE.test(v.desde)) || (v.hasta && !DATE.test(v.hasta));
      if (bad) { setDateError("Revisá las fechas."); return; }
      if (v.desde && v.hasta && v.desde > v.hasta) { setDateError("«Desde» no puede ser posterior a «Hasta»."); return; }
    }
    setDateError(null);
    go(v);
  }
  const onType = (q: string) => {
    setV((cur) => ({ ...cur, q }));
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => start(() => router.push(urlOf({ ...latest.current, q }, more), { scroll: false })), 500);
  };

  const dateWord = values.seccion === "confirmados" ? "Fecha de confirmación" : "Fecha de creación";
  return (
    <form method="get" action="/admin" role="search" aria-label="Buscar y filtrar pedidos" className="ofb" onSubmit={onSubmit} aria-busy={pending} noValidate>
      {values.seccion === "confirmados" ? <input type="hidden" name="seccion" value="confirmados" /> : null}
      <div className="ofb__top">
        <div className="field ofb__q">
          <label htmlFor="of-q">Buscar</label>
          <div className="ofb__box">
            <Icon name="search" width={20} height={20} className="ofb__icon" />
            <input ref={search} id="of-q" name="q" type="search" className="input" value={v.q} maxLength={80} autoComplete="off" spellCheck={false}
              placeholder="Nombre, correo, pedido, operación o importe" aria-keyshortcuts="/" onChange={(e) => onType(e.currentTarget.value)} />
            <button type="submit" className="btn ofb__go" disabled={pending}>{pending ? "Buscando…" : "Buscar"}</button>
          </div>
        </div>
        <button type="button" className="ofb__toggle btn btn--ghost btn--sm" aria-expanded={more} aria-controls="of-more" onClick={() => setMore((m) => !m)}>
          <Icon name="grid" />{more ? "Ocultar filtros" : "Filtros"}{active ? <span className="tabs__n" aria-label={`${active} activos`}>{active}</span> : null}
        </button>
      </div>

      <div id="of-more" className="ofb__more" data-open={more || undefined}>
        <div className="ofb__sel">
          <div className="field">
            <label htmlFor="of-ev">Evento</label>
            <select id="of-ev" name="evento" className="input" value={v.evento} onChange={(e) => set("evento", e.currentTarget.value)}>
              <option value="">Todos los eventos</option>
              {events.map((e) => <option key={e.id} value={e.id}>{e.title}</option>)}
            </select>
          </div>
          {statuses.length > 1 ? (
            <div className="field">
              <label htmlFor="of-st">Estado</label>
              <select id="of-st" name="estado" className="input" value={v.estado} onChange={(e) => set("estado", e.currentTarget.value)}>
                {statuses.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
              </select>
            </div>
          ) : null}
          <div className="field">
            <label htmlFor="of-o">Orden</label>
            <select id="of-o" name="orden" className="input" value={v.orden} onChange={(e) => set("orden", e.currentTarget.value)}>
              {orders.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
          </div>
        </div>

        <fieldset className="ofb__period">
          <legend>{dateWord}</legend>
          <div className="seg" role="radiogroup" aria-label={`${dateWord}: período`}>
            {RANGES.map((r) => (
              <button key={r.value || "todo"} type="button" role="radio" aria-checked={v.rango === r.value} className="seg__opt"
                onClick={() => (r.value === "fechas" ? setV({ ...v, rango: "fechas" }) : go({ ...v, rango: r.value, desde: "", hasta: "" }))}>
                {r.label}
              </button>
            ))}
          </div>
          {v.rango === "fechas" ? (
            <div className="ofb__dates">
              <div className="field"><label htmlFor="of-d">Desde</label>
                <input id="of-d" name="desde" type="date" className="input" value={v.desde} max={v.hasta || undefined} onChange={(e) => setV({ ...v, desde: e.currentTarget.value })} /></div>
              <div className="field"><label htmlFor="of-h">Hasta</label>
                <input id="of-h" name="hasta" type="date" className="input" value={v.hasta} min={v.desde || undefined} onChange={(e) => setV({ ...v, hasta: e.currentTarget.value })} /></div>
              <button type="submit" className="btn btn--ghost ofb__apply" disabled={pending}>Aplicar fechas</button>
              {dateError ? <p role="alert" className="err ofb__err">{dateError}</p> : null}
            </div>
          ) : null}
        </fieldset>
      </div>

      {dirty ? (
        <div className="ofb__active" aria-label="Filtros activos">
          <span className="mute small">Filtrando por:</span>
          <ul>
            {chips.map((c) => (
              <li key={c.label}><Link prefetch={false} scroll={false} href={c.href} className="fchip" aria-label={`Quitar el filtro ${c.label}`}>{c.label}<span aria-hidden="true" className="fchip__x">×</span></Link></li>
            ))}
          </ul>
          <Link prefetch={false} scroll={false} href={clearHref} className="link ofb__clear">Limpiar filtros</Link>
        </div>
      ) : null}
    </form>
  );
}
