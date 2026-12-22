import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { DoorRefresh } from "@/components/door-refresh";
import { Icon } from "@/components/icons";
import { Pager } from "@/components/pager";
import { StaffPage } from "@/components/staff-page";
import { StaffTopbar } from "@/components/staff-topbar";
import { doorAttendees, doorCodeParam, type AttendeeState } from "@/lib/door";
import { resolveDoor } from "@/lib/door-access";
import { eventLabel } from "@/lib/format";
import { pageFrom } from "@/lib/paging";

export const metadata: Metadata = { title: "Puerta · Lista de entradas" };
export const dynamic = "force-dynamic";

const hora = (iso: string) => new Intl.DateTimeFormat("es-AR", { timeZone: "America/Argentina/Cordoba", hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date(iso));
const STATES: { value: AttendeeState | undefined; label: string }[] = [{ value: undefined, label: "Todas" }, { value: "faltan", label: "Faltan" }, { value: "ingresaron", label: "Ingresaron" }];

/**
 * Lista de entradas del evento para la puerta: quién compró cada una y si ya ingresó. Solo nombre, «entrada N de M», tipo y
 * código de pedido: sin correo, sin celular y sin el código del QR.
 */
export default async function DoorListPage({ searchParams }: { searchParams: Promise<{ evento?: string; q?: string; estado?: string; p?: string }> }) {
  const sp = await searchParams;
  const code = doorCodeParam(sp.evento);
  const access = await resolveDoor(code);
  if (access.kind === "anon") redirect(code ? `/puerta?evento=${code}` : "/puerta");
  if (access.kind === "station" || !access.picked) redirect("/puerta"); // la estación con clave solo escanea
  const { event, entered, active } = access.picked;
  const state: AttendeeState | undefined = sp.estado === "faltan" || sp.estado === "ingresaron" ? sp.estado : undefined;
  const q = (sp.q ?? "").trim().slice(0, 80);
  const page = pageFrom(sp.p);
  const { rows, total } = await doorAttendees(access.supabase, event.id, { q, state, page });
  const home = access.isAdmin ? `/admin/puerta?evento=${event.code}` : `/puerta?evento=${event.code}`;
  const href = (over: { estado?: string | null; q?: string | null; p?: number }) => {
    const params = new URLSearchParams({ evento: event.code });
    const query = over.q === undefined ? q : over.q;
    if (query) params.set("q", query);
    const estado = over.estado === undefined ? state : over.estado;
    if (estado) params.set("estado", estado);
    if (over.p && over.p > 1) params.set("p", String(over.p));
    return `/puerta/lista?${params}`;
  };
  const pending = Math.max(0, active - entered);
  const counts: Record<string, number> = { Todas: active, Faltan: pending, Ingresaron: entered };
  const body = (
    <div className="door-list">
      <header className="door-list__head">
        <Link prefetch={false} className="door-iconbtn" href={home} aria-label="Volver a Puerta"><Icon name="back" width={22} height={22} /></Link>
        <div className="door-list__title">
          <h1 className="h-ui">Lista de entradas</h1>
          <p className="mute">{eventLabel(event.title, event.starts_at)}</p>
        </div>
        <DoorRefresh />
      </header>
      <form method="get" role="search" className="door-search">
        <input type="hidden" name="evento" value={event.code} />
        {state ? <input type="hidden" name="estado" value={state} /> : null}
        <label htmlFor="q" className="sr-only">Buscar por nombre o código de pedido</label>
        <Icon name="search" width={20} height={20} className="door-search__ico" />
        <input id="q" name="q" type="search" enterKeyHint="search" className="input" placeholder="Nombre o código de pedido" defaultValue={q} maxLength={80} autoComplete="off" />
        {q ? <Link prefetch={false} className="door-search__clear" href={href({ q: null })} aria-label="Borrar la búsqueda"><Icon name="close" width={18} height={18} /></Link> : null}
        <button type="submit" className="sr-only">Buscar</button>
      </form>
      <nav className="door-seg" aria-label="Filtrar la lista">
        {STATES.map((s) => (
          <Link key={s.label} prefetch={false} href={href({ estado: s.value ?? null })} className={state === s.value ? "is-on" : undefined} aria-current={state === s.value ? "page" : undefined}>
            <b className="num">{counts[s.label]}</b><span>{s.label}</span>
          </Link>
        ))}
      </nav>
      {q ? <p className="mute small" role="status">{total} {total === 1 ? "resultado" : "resultados"} para «{q}»</p> : null}
      {rows.length ? (
        <ul className="att" aria-label="Entradas">
          {rows.map((r) => {
            const voided = r.ticket_status === "anulado";
            return (
              <li key={`${r.order_code}-${r.seq}`} className={`att__row${r.entered_at ? " att__row--in" : ""}${voided ? " att__row--void" : ""}`}>
                <div className="att__who">
                  <b>{r.holder_name}</b>
                  <span className="mute">Entrada {r.seq} de {r.total} · {r.type_name}</span>
                  <span className="att__code">Pedido #{r.order_code}</span>
                </div>
                {voided
                  ? <span className="status status--no"><Icon name="no" width={18} height={18} />Anulada</span>
                  : r.entered_at
                    ? <span className="status status--ok"><Icon name="ok" width={18} height={18} />Ingresó {hora(r.entered_at)}</span>
                    : <span className="status"><Icon name="wait" width={18} height={18} />Falta</span>}
              </li>
            );
          })}
        </ul>
      ) : (
        <div className="door-empty" role="status"><p><b>{q || state ? "No hay entradas con ese filtro." : "Todavía no hay entradas vendidas para este evento."}</b></p></div>
      )}
      <Pager page={page} total={total} href={(n) => href({ p: n })} label="Páginas de la lista" noun="entradas" />
      <div className="door-fab">
        <Link prefetch={false} className="btn door-fab__btn" href={`/puerta/escanear?evento=${event.code}`}><Icon name="scan" width={24} height={24} />Escanear entradas</Link>
      </div>
    </div>
  );
  return access.isAdmin
    ? <StaffPage current="puerta" title="Puerta" lead="Lista de entradas del evento.">{body}</StaffPage>
    : <><StaffTopbar logoutTo="/puerta" /><div className="page">{body}</div></>;
}
