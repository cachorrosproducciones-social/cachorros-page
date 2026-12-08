import type { Metadata } from "next";
import Link from "next/link";
import { OrderStatusBadgeForEvent } from "@/components/event-admin-status";
import { Icon } from "@/components/icons";
import { DateTile, Meter, Panel, StaffPage } from "@/components/staff-page";
import { NewEventButton } from "@/components/event-admin";
import { requireStaff } from "@/lib/auth";
import { Pager } from "@/components/pager";
import { pageFrom, rangeOf } from "@/lib/paging";
import { eventDay, eventLong, eventMonthShort } from "@/lib/format";

export const metadata: Metadata = { title: "Producción · Eventos" };
export const dynamic = "force-dynamic";

type Row = { id: string; code: string; title: string; starts_at: string; status: string; sales_paused: boolean; venues: { name: string; city: string } | { name: string; city: string }[] | null };

const COLS = "id, code, slug, title, starts_at, status, sales_paused, venues(name, city)";

type Tab = "proximos" | "anteriores";

/**
 * Eventos, en dos pestañas: «Próximos» (del más cercano al más lejano) y «Anteriores» (del más reciente al más viejo).
 * La pestaña queda en la dirección (`?vista=anteriores`) y solo se piden al servidor las 15 filas de su página; de la otra
 * pestaña solo se cuenta cuántos hay (para el número de la pestaña).
 */
export default async function AdminEventsPage({ searchParams }: { searchParams: Promise<{ vista?: string; p?: string }> }) {
  const sp = await searchParams;
  const tab: Tab = sp.vista === "anteriores" ? "anteriores" : "proximos";
  const page = pageFrom(sp.p);
  const { supabase } = await requireStaff("/admin/eventos", ["admin"]);
  const now = new Date().toISOString();
  const upcomingQ = (cols: string, opts: { count: "exact"; head?: boolean }) => supabase.from("events").select(cols, opts).gte("starts_at", now).neq("status", "finished");
  const pastQ = (cols: string, opts: { count: "exact"; head?: boolean }) => supabase.from("events").select(cols, opts).or(`starts_at.lt.${now},status.eq.finished`);
  const [rowsRes, otherRes] = await Promise.all(tab === "proximos"
    ? [upcomingQ(COLS, { count: "exact" }).order("starts_at", { ascending: true }).range(...rangeOf(page)), pastQ("id", { count: "exact", head: true })]
    : [pastQ(COLS, { count: "exact" }).order("starts_at", { ascending: false }).range(...rangeOf(page)), upcomingQ("id", { count: "exact", head: true })]);
  const failure = rowsRes.error ?? otherRes.error;
  if (failure) throw new Error(`No se pudieron leer los eventos: ${failure.message}`);
  const rows = (rowsRes.data ?? []) as unknown as Row[];
  const total = rowsRes.count ?? 0;
  const counts = tab === "proximos" ? { proximos: total, anteriores: otherRes.count ?? 0 } : { proximos: otherRes.count ?? 0, anteriores: total };
  const { data: capacity } = rows.length ? await supabase.rpc("admin_event_capacity", { p_events: rows.map((e) => e.id) }) : { data: [] };
  const capOf = (id: string) => capacity?.find((c) => c.event_id === id);
  const href = (t: Tab, n = 1) => `/admin/eventos?vista=${t}${n > 1 ? `&p=${n}` : ""}`;

  const list = (rows: Row[], muted: boolean) => (
    <ul className="lrows">
      {rows.map((e) => {
        const v = Array.isArray(e.venues) ? e.venues[0] : e.venues;
        const cap = capOf(e.id);
        return (
          <li key={e.id}>
            <Link prefetch={false} href={`/admin/eventos/${e.code}`} className="lrow evrow">
              <DateTile day={eventDay(e.starts_at)} month={eventMonthShort(e.starts_at)} muted={muted || e.status !== "published"} />
              <span className="lrow__main">
                <b>{e.title}</b>
                <small>{e.code.toUpperCase()} · {eventLong(e.starts_at)}{v ? ` · ${v.name}, ${v.city}` : ""}</small>
              </span>
              <span className="lrow__end evrow__end">
                {cap && Number(cap.quota) > 0 && !muted ? <Meter label="Tomadas" value={Number(cap.held)} max={Number(cap.quota)} /> : null}
                <OrderStatusBadgeForEvent status={e.status} paused={e.sales_paused} />
                <Icon name="arrow" width={18} height={18} className="lrow__chev" />
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );

  return (
    <StaffPage
      current="eventos"
      title="Eventos"
      lead="Fechas, direcciones, tandas y cupos. Un evento se publica apenas lo creás; después cargás sus tandas."
      actions={<NewEventButton />}
    >
      {counts.proximos + counts.anteriores === 0 ? (
        <Panel><div className="pnl__pad"><p className="mute">Todavía no hay eventos. Creá el primero con «Nuevo evento».</p></div></Panel>
      ) : (
        <>
          <nav className="tabs evtabs" aria-label="Eventos por fecha">
            <Link prefetch={false} href={href("proximos")} aria-current={tab === "proximos" ? "page" : undefined}>Próximos <span className="tabs__n">{counts.proximos}</span></Link>
            <Link prefetch={false} href={href("anteriores")} aria-current={tab === "anteriores" ? "page" : undefined}>Anteriores <span className="tabs__n">{counts.anteriores}</span></Link>
          </nav>
          <Panel id={tab}>
            {rows.length ? list(rows, tab === "anteriores") : <div className="pnl__pad"><p className="mute">{tab === "proximos" ? "No hay fechas por delante. Creá una con «Nuevo evento»." : "Todavía no hay eventos pasados."}</p></div>}
            <Pager page={page} total={total} href={(n) => href(tab, n)} label={`Páginas de eventos ${tab === "proximos" ? "próximos" : "anteriores"}`} noun="eventos" />
          </Panel>
        </>
      )}
    </StaffPage>
  );
}
