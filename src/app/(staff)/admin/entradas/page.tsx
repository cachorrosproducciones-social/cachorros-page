import type { Metadata } from "next";
import Link from "next/link";
import { Panel, StaffPage } from "@/components/staff-page";
import { requireStaff } from "@/lib/auth";
import { formatArs } from "@/lib/format";

export const metadata: Metadata = { title: "Producción · Entradas vendidas" };
export const dynamic = "force-dynamic";
const PAGE = 50;
const fecha = (iso: string) => new Intl.DateTimeFormat("es-AR", { timeZone: "America/Argentina/Cordoba", day: "2-digit", month: "2-digit", year: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date(iso));
const STATUS = { activo: "Activa", anulado: "Anulada", ingreso: "Ya ingresó" } as const;

export default async function SoldTicketsPage({ searchParams }: { searchParams: Promise<{ evento?: string; estado?: string; q?: string; p?: string }> }) {
  const sp = await searchParams;
  const page = Math.max(1, Number.parseInt(sp.p ?? "1", 10) || 1);
  const estado = sp.estado === "activo" || sp.estado === "anulado" || sp.estado === "ingreso" ? sp.estado : undefined;
  const evento = sp.evento && /^[0-9a-f-]{36}$/i.test(sp.evento) ? sp.evento : undefined;
  const q = (sp.q ?? "").slice(0, 80);
  const { supabase } = await requireStaff("/admin/entradas", ["admin"]);
  const [{ data, error }, { data: events }] = await Promise.all([
    supabase.rpc("admin_sold_tickets", { p_event: evento, p_status: estado, p_search: q || undefined, p_limit: PAGE, p_offset: (page - 1) * PAGE }),
    supabase.from("events").select("id, title").order("starts_at", { ascending: false }),
  ]);
  if (error) throw new Error(`No se pudieron leer las entradas: ${error.message}`);
  const rows = data ?? [];
  const total = Number(rows[0]?.total_count ?? 0);
  const pages = Math.max(1, Math.ceil(total / PAGE));
  const href = (n: number) => `/admin/entradas?${new URLSearchParams({ ...(evento ? { evento } : {}), ...(estado ? { estado } : {}), ...(q ? { q } : {}), p: String(n) })}`;
  return (
    <StaffPage current="entradas" title="Entradas vendidas" lead="Quién compró, para qué fecha y si ya entró. Por seguridad, el código del QR se muestra solo con sus últimos 6 caracteres.">
      <Panel>
        <div className="pnl__pad">
        <form method="get" role="search" className="filters">
          <div className="field"><label htmlFor="f-ev">Evento</label>
            <select id="f-ev" name="evento" className="input" defaultValue={evento ?? ""}><option value="">Todos</option>{(events ?? []).map((e) => <option key={e.id} value={e.id}>{e.title}</option>)}</select></div>
          <div className="field"><label htmlFor="f-st">Estado</label>
            <select id="f-st" name="estado" className="input" defaultValue={estado ?? ""}><option value="">Todos</option><option value="activo">Activas</option><option value="ingreso">Ya ingresaron</option><option value="anulado">Anuladas</option></select></div>
          <div className="field"><label htmlFor="f-q">Comprador o pedido</label>
            <input id="f-q" name="q" className="input" defaultValue={q} maxLength={80} autoComplete="off" placeholder="Nombre, correo o código" /></div>
          <button type="submit" className="btn btn--sm">Filtrar</button>
        </form>
          <p className="mute small" role="status">{total} {total === 1 ? "entrada" : "entradas"}.</p>
        </div>
        {rows.length === 0 ? <p className="mute pnl__pad">No hay entradas con ese filtro.</p> : (
          <ul className="tix-list">
            {rows.map((t) => (
              <li key={t.ticket_id} className="tix-row">
                <span style={{ minWidth: 0 }}>
                  <b style={{ overflowWrap: "anywhere" }}>{t.holder_name ?? "Sin nombre"}</b><br />
                  <small className="mute" style={{ overflowWrap: "anywhere" }}>{t.holder_email}</small>
                </span>
                <span style={{ minWidth: 0 }}>
                  <b>{t.event_title}</b><br />
                  <small className="mute">{t.type_name} · {t.batch_name} · {t.price_cents !== null ? formatArs(t.price_cents) : "—"}</small>
                </span>
                <span>
                  <small className="mute">Pedido #{t.order_code} · entrada {t.seq} · …{t.code_tail}</small><br />
                  <small className="mute">Emitida {fecha(t.issued_at)} h{t.entered_at ? ` · ingresó ${fecha(t.entered_at)} h` : ""}</small>
                </span>
                <span className={`status ${t.status === "anulado" ? "status--no" : t.entered_at ? "status--wait" : "status--ok"}`}>{t.status === "anulado" ? STATUS.anulado : t.entered_at ? STATUS.ingreso : STATUS.activo}</span>
              </li>
            ))}
          </ul>
        )}
        {pages > 1 ? (
          <nav className="listfoot" aria-label="Páginas">
            <span>Página {page} de {pages}</span>
            <span className="tools">
              {page > 1 ? <Link prefetch={false} className="btn btn--ghost btn--sm" href={href(page - 1)}>Anterior</Link> : null}
              {page < pages ? <Link prefetch={false} className="btn btn--ghost btn--sm" href={href(page + 1)}>Siguiente</Link> : null}
            </span>
          </nav>
        ) : null}
      </Panel>
    </StaffPage>
  );
}
