"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";
import { deleteBatchAction, saveBatchAction, saveEventAction } from "@/app/(staff)/admin/eventos/actions";
import { formatArs, isoToCordobaLocal } from "@/lib/format";
import { Field } from "./field";
import { Icon } from "./icons";
import { Meter } from "./staff-ui";
import { Button } from "./ui";

export interface VenueOption { id: string; name: string; city: string }
export interface AdminEvent { id: string; slug: string; title: string; summary: string; starts_at: string; venue_id: string; status: string; sales_paused: boolean; cover_path: string | null }
export interface AdminBatch { id: string; name: string; price_cents: number; quota: number; sales_start: string | null; sales_end: string | null; held: number }

const STATUS: [string, string][] = [["draft", "Borrador (no se ve en el sitio)"], ["published", "Publicado"], ["cancelled", "Cancelado"], ["finished", "Finalizado (pasa a la galería)"]];

const slugify = (t: string) => t.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80);

function Alert({ kind, children }: { kind: "ok" | "err"; children: React.ReactNode }) {
  return <div role={kind === "err" ? "alert" : "status"} className="alert"><Icon name={kind === "err" ? "warn" : "ok"} width={26} height={26} /><div>{children}</div></div>;
}

/** Alta y edición de un evento. Publicar o pausar la venta cambia lo que ve el público en el momento. */
export function EventForm({ event, venues, batches }: { event: AdminEvent | null; venues: VenueOption[]; batches: AdminBatch[] }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [title, setTitle] = useState(event?.title ?? "");
  const [slug, setSlug] = useState(event?.slug ?? "");
  const [msg, setMsg] = useState<{ kind: "ok" | "err"; text: string } | null>(null);

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setMsg(null);
    start(async () => {
      const res = await saveEventAction({
        id: event?.id,
        title: String(f.get("title") ?? ""),
        slug: String(f.get("slug") ?? ""),
        summary: String(f.get("summary") ?? ""),
        startsAt: String(f.get("startsAt") ?? ""),
        venueId: String(f.get("venueId") ?? ""),
        status: String(f.get("status") ?? "draft"),
        salesPaused: f.get("salesPaused") === "on",
      });
      if (!res.ok) { setMsg({ kind: "err", text: res.error }); return; }
      if (!event) { router.replace(`/admin/eventos/${res.id}`); return; }
      setMsg({ kind: "ok", text: "Guardado." });
      router.refresh();
    });
  }

  return (
    <div className="stack-lg">
      <section className="pnl" aria-labelledby="t-datos">
      <div className="pnl__head"><h2 className="pnl__title" id="t-datos">Datos del evento</h2></div>
      <form className="pnl__pad" onSubmit={onSubmit} noValidate>
        <Field label="Título" name="title" value={title} onChange={(e) => { setTitle(e.target.value); if (!event) setSlug(slugify(e.target.value)); }} />
        <Field label="Enlace (slug)" name="slug" value={slug} onChange={(e) => setSlug(e.target.value)} hint="Va en la URL pública: /eventos/enlace. Solo minúsculas, números y guiones." />
        <Field label="Descripción" name="summary" multiline defaultValue={event?.summary ?? ""} />
        <div className="fgrid">
        <Field label="Fecha y hora (Córdoba)" name="startsAt" type="datetime-local" defaultValue={event ? isoToCordobaLocal(event.starts_at) : ""} />
        <div className="field">
          <label htmlFor="venueId">Salón</label>
          <select id="venueId" name="venueId" className="input" defaultValue={event?.venue_id ?? venues[0]?.id}>
            {venues.map((v) => <option key={v.id} value={v.id}>{v.name} · {v.city}</option>)}
          </select>
        </div>
        <div className="field">
          <label htmlFor="status">Estado</label>
          <select id="status" name="status" className="input" defaultValue={event?.status ?? "draft"}>
            {STATUS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
          <span className="hint">Para publicar, el evento necesita al menos una tanda con cupo.</span>
        </div>
        </div>
        <label className="check"><input type="checkbox" name="salesPaused" defaultChecked={event?.sales_paused ?? false} /><span>Pausar la venta. Las entradas ya emitidas siguen funcionando.</span></label>
        {msg ? <Alert kind={msg.kind}>{msg.text}</Alert> : null}
        <div className="tools">
          <Button type="submit" disabled={pending}>{pending ? "Guardando…" : event ? "Guardar cambios" : "Crear borrador"}</Button>
          {event ? <Link prefetch={false} className="btn btn--ghost" href={`/eventos/${event.slug}`} target="_blank">Ver ficha pública</Link> : null}
        </div>
      </form>
      </section>
      {event ? <Batches eventId={event.id} batches={batches} /> : <p className="small mute">Guardá el borrador para cargar las tandas.</p>}
    </div>
  );
}

function Batches({ eventId, batches }: { eventId: string; batches: AdminBatch[] }) {
  return (
    <section className="pnl" aria-labelledby="t-tandas">
      <div className="pnl__head"><h2 id="t-tandas" className="pnl__title">Tandas y cupos</h2><span className="small mute">{batches.length} {batches.length === 1 ? "tanda" : "tandas"}</span></div>
      <div className="pnl__pad">
        {batches.map((b) => <BatchRow key={b.id} eventId={eventId} batch={b} />)}
        <BatchRow key={`new-${batches.length}`} eventId={eventId} batch={null} />
      </div>
    </section>
  );
}

function BatchRow({ eventId, batch }: { eventId: string; batch: AdminBatch | null }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<{ kind: "ok" | "err"; text: string } | null>(null);

  function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setMsg(null);
    start(async () => {
      const res = await saveBatchAction({
        eventId, id: batch?.id,
        name: String(f.get("name") ?? ""), price: String(f.get("price") ?? ""), quota: Number(f.get("quota")),
        salesStart: String(f.get("salesStart") ?? ""), salesEnd: String(f.get("salesEnd") ?? ""),
      });
      if (!res.ok) { setMsg({ kind: "err", text: res.error }); return; }
      setMsg({ kind: "ok", text: batch ? "Tanda guardada." : "Tanda creada." });
      router.refresh();
    });
  }
  function remove() {
    if (!batch) return;
    start(async () => {
      const res = await deleteBatchAction(batch.id);
      if (!res.ok) { setMsg({ kind: "err", text: res.error }); return; }
      router.refresh();
    });
  }

  return (
    <form className={`batch${batch ? "" : " batch--new"}`} onSubmit={save} noValidate aria-label={batch ? `Tanda ${batch.name}` : "Nueva tanda"}>
      <div className="batch__head">
        <b>{batch ? `${batch.name} · ${formatArs(batch.price_cents)}` : "Agregar tanda"}</b>
        {batch && batch.quota > 0 ? <Meter label={`${batch.held} retenidas de ${batch.quota}`} value={batch.held} max={batch.quota} /> : null}
      </div>
      <div className="fgrid fgrid--3">
        <Field label="Nombre" name="name" defaultValue={batch?.name ?? ""} />
        <Field label="Precio (ARS)" name="price" inputMode="decimal" defaultValue={batch ? String(batch.price_cents / 100) : ""} />
        <Field label="Cupo" name="quota" type="number" min={0} defaultValue={batch?.quota ?? ""} hint={batch ? `No puede ser menor a ${batch.held} (ya retenidas).` : undefined} />
      </div>
      <div className="fgrid">
        <Field label="Venta desde (opcional)" name="salesStart" type="datetime-local" defaultValue={batch?.sales_start ? isoToCordobaLocal(batch.sales_start) : ""} />
        <Field label="Venta hasta (opcional)" name="salesEnd" type="datetime-local" defaultValue={batch?.sales_end ? isoToCordobaLocal(batch.sales_end) : ""} />
      </div>
      {msg ? <Alert kind={msg.kind}>{msg.text}</Alert> : null}
      <div className="tools">
        <Button type="submit" small disabled={pending}>{batch ? "Guardar tanda" : "Agregar tanda"}</Button>
        {batch ? <Button variant="ghost" small disabled={pending} onClick={remove}>Borrar tanda</Button> : null}
      </div>
    </form>
  );
}
