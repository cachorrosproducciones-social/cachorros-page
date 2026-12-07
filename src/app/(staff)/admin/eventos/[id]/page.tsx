import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { EventForm, type AdminBatch } from "@/components/event-admin";
import { OrderStatusBadgeForEvent } from "@/components/event-admin-status";
import { Icon } from "@/components/icons";
import { ImageReplacer } from "@/components/image-replacer";
import { Meter, Panel, StaffPage } from "@/components/staff-page";
import { requireStaff } from "@/lib/auth";
import { countdownText, eventLong } from "@/lib/format";
import { mediaUrl } from "@/lib/site-settings";

export const metadata: Metadata = { title: "Producción · Editar evento" };
export const dynamic = "force-dynamic";

/** Editor de un evento: a la izquierda los datos y las tandas; a la derecha (fija al desplazarse) el estado, el cupo y la foto. */
export default async function EditEventPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const { supabase } = await requireStaff(`/admin/eventos/${id}`, ["admin"]);
  await supabase.rpc("expire_stale_orders");

  const [{ data: event }, { data: venues }, { data: types }] = await Promise.all([
    supabase.from("events").select("id, slug, title, summary, starts_at, venue_id, status, sales_paused, cover_path, cover_alt").eq("id", id).maybeSingle(),
    supabase.from("venues").select("id, name, city").order("name"),
    supabase.from("ticket_types").select("ticket_batches(id, name, price_cents, quota, sales_start, sales_end)").eq("event_id", id),
  ]);
  if (!event) notFound();

  const raw = (types ?? []).flatMap((t) => t.ticket_batches ?? []);
  const batches: AdminBatch[] = await Promise.all(
    raw.map(async (b) => {
      const { data: available } = await supabase.rpc("batch_available", { p_batch: b.id });
      return { ...b, held: Math.max(0, b.quota - (available ?? b.quota)) };
    }),
  );
  const quota = batches.reduce((n, b) => n + b.quota, 0);
  const held = batches.reduce((n, b) => n + b.held, 0);
  const left = countdownText(event.starts_at);

  return (
    <StaffPage
      current="eventos"
      width="wide"
      back={{ href: "/admin/eventos", label: "Eventos" }}
      title={event.title}
      lead={`${eventLong(event.starts_at)}${left ? ` · ${left}` : ""}`}
      actions={<OrderStatusBadgeForEvent status={event.status} paused={event.sales_paused} />}
    >
      <div className="cols-main">
        <EventForm event={event} venues={venues ?? []} batches={batches} />
        <div className="cols-main__aside stack-lg">
          <Panel title="Venta" id="venta">
            <div className="pnl__pad">
              {quota > 0 ? <Meter label="Entradas tomadas" value={held} max={quota} /> : <p className="mute small">Cargá una tanda con cupo para poder publicar.</p>}
              <div className="tools">
                <a className="btn btn--ghost btn--sm" href={`/eventos/${event.slug}`} target="_blank" rel="noopener noreferrer">Ver ficha pública<span className="sr-only"> (se abre en una pestaña nueva)</span></a>
                <Link prefetch={false} className="btn btn--ghost btn--sm" href={`/puerta/${event.slug}`}><Icon name="scan" />Puerta</Link>
              </div>
            </div>
          </Panel>
          <ImageReplacer
            title="Foto del evento"
            target={`event:${event.id}`}
            currentSrc={mediaUrl(event.cover_path ?? "/media/pista-02.jpg")}
            currentAlt={event.cover_alt ?? "Foto ilustrativa de una noche de baile"}
            hint="Se ve en la agenda, la ficha y la galería. Si no subís una, se usa la foto de ejemplo del sitio."
          />
        </div>
      </div>
    </StaffPage>
  );
}
