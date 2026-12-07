import type { Metadata } from "next";
import Link from "next/link";
import { OrderStatusBadgeForEvent } from "@/components/event-admin-status";
import { Icon } from "@/components/icons";
import { DateTile, Meter, Panel, StaffPage } from "@/components/staff-page";
import { LinkButton } from "@/components/ui";
import { requireStaff } from "@/lib/auth";
import { eventDay, eventLong, eventMonthShort } from "@/lib/format";

export const metadata: Metadata = { title: "Producción · Eventos" };
export const dynamic = "force-dynamic";

type Row = { id: string; title: string; starts_at: string; status: string; sales_paused: boolean; venues: { name: string; city: string } | { name: string; city: string }[] | null };

/** Separa por fecha en el momento del pedido: lo que viene (más cercano primero) y lo que ya pasó (más reciente primero). */
function splitByDate(all: Row[]) {
  const now = Date.now();
  const upcoming = all.filter((e) => new Date(e.starts_at).getTime() >= now && e.status !== "finished");
  return { upcoming, past: all.filter((e) => !upcoming.includes(e)).reverse() };
}

/** Eventos: primero los que vienen (del más cercano al más lejano), después los que ya pasaron. Cada fila con su cupo tomado. */
export default async function AdminEventsPage() {
  const { supabase } = await requireStaff("/admin/eventos", ["admin"]);
  const [{ data, error }, { data: capacity }] = await Promise.all([
    supabase.from("events").select("id, slug, title, starts_at, status, sales_paused, venues(name, city)").order("starts_at", { ascending: true }),
    supabase.rpc("admin_event_capacity"),
  ]);
  if (error) throw new Error(`No se pudieron leer los eventos: ${error.message}`);
  const all = (data ?? []) as Row[];
  const { upcoming, past } = splitByDate(all);
  const capOf = (id: string) => capacity?.find((c) => c.event_id === id);

  const list = (rows: Row[], muted: boolean) => (
    <ul className="lrows">
      {rows.map((e) => {
        const v = Array.isArray(e.venues) ? e.venues[0] : e.venues;
        const cap = capOf(e.id);
        return (
          <li key={e.id}>
            <Link prefetch={false} href={`/admin/eventos/${e.id}`} className="lrow evrow">
              <DateTile day={eventDay(e.starts_at)} month={eventMonthShort(e.starts_at)} muted={muted || e.status !== "published"} />
              <span className="lrow__main">
                <b>{e.title}</b>
                <small>{eventLong(e.starts_at)}{v ? ` · ${v.name}, ${v.city}` : ""}</small>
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
      lead="Fechas, salones, tandas y cupos. Un evento se crea como borrador y se publica cuando tiene al menos una tanda con cupo."
      actions={<LinkButton href="/admin/eventos/nuevo" icon="arrow">Nuevo evento</LinkButton>}
    >
      {all.length === 0 ? (
        <Panel><div className="pnl__pad"><p className="mute">Todavía no hay eventos. Creá el primero como borrador.</p></div></Panel>
      ) : (
        <>
          <Panel title={`Próximos · ${upcoming.length}`} id="proximos">
            {upcoming.length ? list(upcoming, false) : <div className="pnl__pad"><p className="mute">No hay fechas por delante.</p></div>}
          </Panel>
          {past.length ? <Panel title={`Anteriores · ${past.length}`} id="anteriores">{list(past, true)}</Panel> : null}
        </>
      )}
    </StaffPage>
  );
}
