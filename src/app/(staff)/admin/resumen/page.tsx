import type { Metadata } from "next";
import Link from "next/link";
import { Icon, type IconName } from "@/components/icons";
import { DateTile, Meter, Panel, StaffPage } from "@/components/staff-page";
import { requireStaff } from "@/lib/auth";
import { countdownText, eventDay, eventLong, eventMonthShort, formatArs } from "@/lib/format";

export const metadata: Metadata = { title: "Producción · Resumen" };
export const dynamic = "force-dynamic";

const SHORTCUTS: { href: string; icon: IconName; t: string; d: string }[] = [
  { href: "/admin/entradas", icon: "tix", t: "Ver quién compró", d: "Entradas emitidas por evento, con su estado en la puerta." },
  { href: "/admin/usuarios", icon: "users", t: "Gestionar usuarios", d: "Buscar compradores y dar o quitar roles del equipo." },
  { href: "/admin/sitio/portada", icon: "layout", t: "Cambiar la portada", d: "Las fotos del carrusel y el título de la página de inicio." },
  { href: "/admin/sitio/apariencia", icon: "palette", t: "Cambiar el tema", d: "El color de acento de todo el sitio según la noche." },
];

/**
 * Tablero de administración: primero lo que pide acción (pedidos esperando revisión), después la próxima fecha
 * (cuánto falta y cuánto cupo queda) y al final las cifras generales y los atajos.
 */
export default async function OverviewPage() {
  const { supabase } = await requireStaff("/admin/resumen", ["admin"]);
  const nowIso = new Date().toISOString();
  const [{ data, error }, { data: next }, { data: capacity }] = await Promise.all([
    supabase.rpc("admin_overview"),
    supabase.from("events").select("id, slug, title, starts_at, sales_paused, venues(name, city)").eq("status", "published").gt("starts_at", nowIso).order("starts_at").limit(1).maybeSingle(),
    supabase.rpc("admin_event_capacity"),
  ]);
  if (error) throw new Error(`No se pudo leer el resumen: ${error.message}`);
  const o = data?.[0];
  const inReview = Number(o?.orders_in_review ?? 0);
  const cap = next ? capacity?.find((c) => c.event_id === next.id) : undefined;
  const venue = next ? (Array.isArray(next.venues) ? next.venues[0] : next.venues) : null;
  const left = next ? countdownText(next.starts_at) : null;

  const stats: [string, string, string][] = [
    ["Recaudado", formatArs(Number(o?.revenue_cents ?? 0)), "Pedidos confirmados"],
    ["Entradas activas", String(o?.tickets_active ?? 0), "Emitidas y no anuladas"],
    ["Ya ingresaron", String(o?.tickets_entered ?? 0), "Escaneadas en la puerta"],
    ["Pedidos confirmados", String(o?.orders_confirmed ?? 0), "Pago verificado"],
    ["Usuarios", String(o?.users_count ?? 0), `${o?.staff_count ?? 0} con rol del equipo`],
  ];

  return (
    <StaffPage current="resumen" title="Resumen" lead="Lo que pide atención hoy, la próxima noche y las cifras generales de la venta.">
      {inReview > 0 ? (
        <Panel tone="hot">
          <div className="callout">
            <div className="callout__text">
              <span className="callout__n num" aria-hidden="true">{inReview}</span>
              <span><b>{inReview === 1 ? "1 pedido espera revisión" : `${inReview} pedidos esperan revisión`}</b><small>Cotejá la transferencia con la cuenta y confirmá u observá cada uno.</small></span>
            </div>
            <Link prefetch={false} className="btn btn--hot" href="/admin">Revisar pedidos<Icon name="arrow" width={20} height={20} /></Link>
          </div>
        </Panel>
      ) : (
        <Panel>
          <div className="callout">
            <div className="callout__text"><Icon name="ok" width={28} height={28} /><span><b>No hay pedidos esperando revisión</b><small>Cuando alguien suba un comprobante, va a aparecer acá.</small></span></div>
            <Link prefetch={false} className="btn btn--ghost btn--sm" href="/admin">Ver pedidos</Link>
          </div>
        </Panel>
      )}

      <div className="cols-main">
        <Panel title="La próxima noche" id="proxima">
          {next ? (
            <div className="next">
              <DateTile day={eventDay(next.starts_at)} month={eventMonthShort(next.starts_at)} />
              <div className="next__body">
                <p className="next__title">{next.title}</p>
                <div className="next__meta">
                  <span>{eventLong(next.starts_at)}</span>
                  {venue ? <span>{venue.name}, {venue.city}</span> : null}
                  {left ? <span><b>{left}</b></span> : null}
                  {next.sales_paused ? <span className="status status--warn"><Icon name="warn" />Venta pausada</span> : null}
                </div>
                {cap && Number(cap.quota) > 0 ? <Meter label="Entradas tomadas" value={Number(cap.held)} max={Number(cap.quota)} /> : <p className="mute small">Todavía no tiene tandas con cupo.</p>}
                <div className="next__actions">
                  <Link prefetch={false} className="btn btn--sm" href={`/admin/eventos/${next.id}`}>Editar evento</Link>
                  <Link prefetch={false} className="btn btn--ghost btn--sm" href={`/puerta/${next.slug}`}><Icon name="scan" />Abrir la puerta</Link>
                  <a className="btn btn--ghost btn--sm" href={`/eventos/${next.slug}`} target="_blank" rel="noopener noreferrer">Ver ficha<span className="sr-only"> (se abre en una pestaña nueva)</span></a>
                </div>
              </div>
            </div>
          ) : (
            <div className="pnl__pad">
              <p className="mute">No hay fechas publicadas por delante.</p>
              <div><Link prefetch={false} className="btn btn--sm" href="/admin/eventos/nuevo">Crear un evento</Link></div>
            </div>
          )}
        </Panel>

        <Panel title="Atajos" id="atajos" className="cols-main__aside">
          <ul className="lrows">
            {SHORTCUTS.map((s) => (
              <li key={s.href}>
                <Link prefetch={false} href={s.href} className="lrow">
                  <span className="lrow__icon" aria-hidden="true"><Icon name={s.icon} /></span>
                  <span className="lrow__main"><b>{s.t}</b><small>{s.d}</small></span>
                  <Icon name="arrow" width={18} height={18} className="lrow__chev" />
                </Link>
              </li>
            ))}
          </ul>
        </Panel>
      </div>

      <Panel title="Cifras generales" id="cifras">
        <dl className="kpis">
          {stats.map(([k, v, h]) => (
            <div key={k}><dt>{k}</dt><dd className="kpis__v">{v}</dd><dd className="kpis__h">{h}</dd></div>
          ))}
        </dl>
      </Panel>
    </StaffPage>
  );
}
