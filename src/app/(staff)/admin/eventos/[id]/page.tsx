import type { Metadata } from "next";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { Batches, DeleteEvent, EventForm, type AdminBatch } from "@/components/event-admin";
import { EventTickets, type SoldTicket } from "@/components/event-tickets";
import { OrderStatusBadgeForEvent } from "@/components/event-admin-status";
import { ImageReplacer } from "@/components/image-replacer";
import { Panel, StaffPage } from "@/components/staff-page";
import { requireStaff } from "@/lib/auth";
import { countdownText, eventLong, formatArs } from "@/lib/format";
import { isUnlimited, TICKETS_PAGE_SIZE } from "@/lib/batches";
import { mediaUrl } from "@/lib/site-settings";

export const metadata: Metadata = { title: "Producción · Editar evento" };
export const dynamic = "force-dynamic";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Editor de un evento: a la izquierda los datos; a la derecha las tandas y la foto.
 * La dirección usa el código corto del evento (`/admin/eventos/cs0001`); una dirección vieja con el id largo redirige a la del código.
 */
export default async function EditEventPage({ params }: { params: Promise<{ id: string }> }) {
  const { id: key } = await params;
  const code = key.toLowerCase();
  if (!/^cs[0-9]{4,}$/.test(code) && !UUID.test(key)) notFound();
  const { supabase } = await requireStaff(`/admin/eventos/${key}`, ["admin"]);
  if (UUID.test(key)) {
    const { data: old } = await supabase.from("events").select("code").eq("id", key).maybeSingle();
    if (!old) notFound();
    permanentRedirect(`/admin/eventos/${old.code}`);
  }
  if (code !== key) permanentRedirect(`/admin/eventos/${code}`);
  const { data: found } = await supabase.from("events").select("id").eq("code", code).maybeSingle();
  if (!found) notFound();
  const id = found.id;
  await supabase.rpc("expire_stale_orders");

  const [{ data: event }, { data: types }, { data: confirmed }, { count: active }, { count: entered }, { count: inReview }, { data: sold }] = await Promise.all([
    supabase.from("events").select("id, slug, title, summary, starts_at, status, sales_paused, cover_path, cover_alt, venues(name, city, address)").eq("id", id).maybeSingle(),
    supabase.from("ticket_types").select("ticket_batches(id, name, price_cents, quota, sales_start, sales_end)").eq("event_id", id),
    supabase.from("orders").select("total_cents").eq("event_id", id).eq("status", "confirmado"),
    supabase.from("tickets").select("id", { count: "exact", head: true }).eq("event_id", id).eq("status", "activo"),
    supabase.from("scans").select("id", { count: "exact", head: true }).eq("event_id", id).eq("result", "aceptado"),
    supabase.from("orders").select("id", { count: "exact", head: true }).eq("event_id", id).eq("status", "en_revision"),
    supabase.rpc("admin_sold_tickets", { p_event: id, p_limit: TICKETS_PAGE_SIZE, p_offset: 0 }),
  ]);
  if (!event) notFound();

  const raw = (types ?? []).flatMap((t) => t.ticket_batches ?? []);
  const batches: AdminBatch[] = await Promise.all(
    raw.map(async (b) => {
      const { data: available } = await supabase.rpc("batch_available", { p_batch: b.id });
      return { ...b, held: Math.max(0, b.quota - (available ?? b.quota)) };
    }),
  );
  const left = countdownText(event.starts_at);
  const limited = batches.filter((b) => !isUnlimited(b.quota));
  const quota = limited.reduce((n, b) => n + b.quota, 0);
  const held = limited.reduce((n, b) => n + b.held, 0);
  const revenue = (confirmed ?? []).reduce((n, o) => n + Number(o.total_cents), 0);
  const stats: [string, string, string][] = [
    ["Recaudado", formatArs(revenue), "Pedidos confirmados"],
    ["Pedidos confirmados", String(confirmed?.length ?? 0), "Pago verificado"],
    ["Entradas activas", String(active ?? 0), "Emitidas y no anuladas"],
    ["Ya ingresaron", String(entered ?? 0), "Escaneadas en la puerta"],
    ["Entradas tomadas", quota > 0 ? `${held} de ${quota}` : String(held), quota > 0 ? "Retenidas del cupo" : "Tandas sin límite de cupo"],
  ];

  return (
    <StaffPage
      current="eventos"
      back={{ href: "/admin/eventos", label: "Eventos" }}
      title={event.title}
      lead={`${code.toUpperCase()} · ${eventLong(event.starts_at)}${left ? ` · ${left}` : ""}`}
      actions={<OrderStatusBadgeForEvent status={event.status} paused={event.sales_paused} />}
    >
      <Panel title="Cifras del evento" id="cifras">
        <dl className="kpis">
          {stats.map(([k, v, h]) => (
            <div key={k}><dt>{k}</dt><dd className="kpis__v">{v}</dd><dd className="kpis__h">{h}</dd></div>
          ))}
        </dl>
        {inReview ? <p className="pnl__pad small review-note"><b>{inReview === 1 ? "1 pedido espera revisión" : `${inReview} pedidos esperan revisión`}</b><Link prefetch={false} className="btn btn--ghost btn--sm" href={`/admin?evento=${id}`}>Revisar pedidos</Link></p> : null}
      </Panel>

      <div className="cols-main">
        <EventForm event={{ ...event, venue: Array.isArray(event.venues) ? event.venues[0] ?? null : event.venues }} />
        <div className="cols-main__aside stack-lg">
          <Batches eventId={event.id} batches={batches} />
          <ImageReplacer
            title="Foto del evento"
            noAlt
            target={`event:${event.id}`}
            currentSrc={mediaUrl(event.cover_path ?? "/media/pista-02.jpg")}
            currentAlt={event.cover_alt ?? "Foto ilustrativa de una noche de baile"}
            hint="Se ve en la agenda, la ficha y la galería. Si no subís una, se usa la foto de ejemplo del sitio."
          />
        </div>
      </div>

      <EventTickets eventId={event.id} initialRows={(sold ?? []) as unknown as SoldTicket[]} initialTotal={Number(sold?.[0]?.total_count ?? 0)} />

      <DeleteEvent event={{ id: event.id, title: event.title }} />
    </StaffPage>
  );
}
