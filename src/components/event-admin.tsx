"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition, type FormEvent } from "react";
import { deleteBatchAction, deleteEventAction, saveBatchAction, saveEventAction } from "@/app/(staff)/admin/eventos/actions";
import { dayFromSaleEnd, isUnlimited } from "@/lib/batches";
import { formatArs, isoToCordobaLocal } from "@/lib/format";
import { Field } from "./field";
import { Icon } from "./icons";
import { ConfirmDialog, Modal } from "./modal";
import { Meter } from "./staff-ui";
import { useToast } from "./toast";
import { Button } from "./ui";

export interface AdminEvent { id: string; slug: string; title: string; summary: string; starts_at: string; sales_paused: boolean; cover_path: string | null; venue: { name: string; city: string; address: string | null } | null }
const CLOSE_RULE = "La tanda se cierra cuando se agota el cupo, cuando llega la fecha de cierre, o lo primero que ocurra si cargás las dos. Completá al menos una.";

export interface AdminBatch { id: string; name: string; price_cents: number; quota: number; sales_start: string | null; sales_end: string | null; held: number }

function Alert({ kind, children }: { kind: "ok" | "err"; children: React.ReactNode }) {
  return <div role={kind === "err" ? "alert" : "status"} className="alert"><Icon name={kind === "err" ? "warn" : "ok"} width={26} height={26} /><div>{children}</div></div>;
}

function VenueFields({ venue, error }: { venue?: AdminEvent["venue"]; error?: string }) {
  return (
    <>
      <div className="fgrid">
        <Field label="Nombre del salón" name="venueName" defaultValue={venue?.name} maxLength={120} required error={error} />
        <Field label="Localidad" name="venueCity" defaultValue={venue?.city} maxLength={80} required />
      </div>
      <Field label="Dirección del salón" name="venueAddress" defaultValue={venue?.address ?? ""} maxLength={300}
        placeholder="Ej.: Av. San Martín 123" hint="Calle y número para Cómo llegar. Si lo dejás vacío, se conserva la dirección que ya tenga ese salón." />
    </>
  );
}

function readVenue(form: FormData) {
  const name = String(form.get("venueName") ?? "").trim();
  const city = String(form.get("venueCity") ?? "").trim();
  const address = String(form.get("venueAddress") ?? "").trim();
  return name.length >= 2 && city.length >= 2 ? { name, city, address } : null;
}

/**
 * «Nuevo evento»: una ventana con lo mínimo (nombre, fecha, dirección, descripción). El enlace público se genera solo y el evento
 * queda publicado; las tandas y la foto se cargan en la página del evento, adonde se va al crearlo.
 */
export function NewEventButton() {
  const router = useRouter();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button icon="plus" aria-haspopup="dialog" onClick={() => setOpen(true)}>Nuevo evento</Button>
      {open ? <NewEventModal onClose={() => setOpen(false)} onCreated={(code, partial) => { if (!partial) toast.success("Ya está publicado en el sitio. Cargá las tandas y la foto desde acá.", { title: "Evento creado" }); router.push(`/admin/eventos/${code}`); }} /> : null}
    </>
  );
}

interface DraftBatch { key: number; name: string; price: string; quota: string; from: string; to: string }
let batchKey = 0;

function NewEventModal({ onClose, onCreated }: { onClose: () => void; onCreated: (id: string, partial?: boolean) => void }) {
  const toast = useToast();
  const [pending, start] = useTransition();
  const [venueError, setVenueError] = useState<string | undefined>();
  const [error, setError] = useState<string | null>(null);
  const [created, setCreated] = useState<string | null>(null); // el evento ya existe pero la foto falló: se ofrece seguir igual
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const [rows, setRows] = useState<DraftBatch[]>([]);
  const [batchError, setBatchError] = useState<string | null>(null);
  const setRow = (key: number, patch: Partial<DraftBatch>) => setRows((r) => r.map((x) => (x.key === key ? { ...x, ...patch } : x)));
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);
  const formId = "new-event-form";

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (created) { onCreated(created, true); return; }
    const f = new FormData(e.currentTarget);
    setError(null);
    const venue = readVenue(f);
    if (!venue) { setVenueError("Completá el nombre del salón y la localidad."); toast.warning("Completá el nombre del salón y la localidad.", { title: "Faltan datos del evento" }); return; }
    if (file && file.size > 5 * 1024 * 1024) { setError("La imagen pesa más de 5 MB. Comprimila o achicala antes de subirla."); toast.warning("La imagen pesa más de 5 MB. Comprimila o achicala antes de subirla.", { title: "Imagen demasiado pesada" }); return; }
    const bad = rows.findIndex((r) => !r.name.trim() || !r.price.trim() || (r.quota.trim() !== "" && !/^[0-9]+$/.test(r.quota.trim())));
    if (bad >= 0) { const m = `Completá el nombre y el precio de la tanda ${bad + 1} (y un cupo con números), o quitala.`; setBatchError(m); toast.warning(m, { title: "Tanda incompleta" }); return; }
    const open = rows.findIndex((r) => r.quota.trim() === "" && !r.to);
    if (open >= 0) { const m = `La tanda ${open + 1} necesita un cupo, una fecha de cierre o las dos.`; setBatchError(m); toast.warning(m, { title: "Tanda sin cierre" }); return; }
    setBatchError(null);
    setVenueError(undefined);
    const batches = rows.map((r) => ({ name: r.name.trim(), price: r.price.trim(), quota: r.quota.trim() === "" ? null : Number(r.quota), salesStart: r.from, salesEnd: r.to }));
    start(async () => {
      const res = await saveEventAction({ title: String(f.get("title") ?? ""), summary: String(f.get("summary") ?? ""), startsAt: String(f.get("startsAt") ?? ""), venue, batches });
      if (!res.ok) { setError(res.error); toast.error(res.error, { title: "No se pudo crear el evento" }); return; }
      if (file) {
        try {
          const body = new FormData();
          body.set("file", file); body.set("target", `event:${res.id}`);
          const up = await fetch("/api/admin/imagen", { method: "POST", body });
          if (!up.ok) {
            const d = (await up.json().catch(() => ({}))) as { error?: string };
            const m = `La imagen no se pudo subir: ${d.error ?? "probá de nuevo."} Podés cargarla desde la página del evento.`;
            setCreated(res.code); setError(`El evento se creó, pero ${m.charAt(0).toLowerCase()}${m.slice(1)}`); toast.warning(m, { title: "Evento creado, sin imagen" });
            return;
          }
        } catch {
          setCreated(res.code); setError("El evento se creó, pero no hay conexión para subir la imagen. Podés cargarla desde la página del evento."); toast.warning("No hay conexión para subir la imagen. Podés cargarla desde la página del evento.", { title: "Evento creado, sin imagen" });
          return;
        }
      }
      onCreated(res.code);
    });
  }

  return (
    <Modal
      size="md"
      dismissOnBackdrop={false}
      title="Nuevo evento"
      lead="Se publica apenas lo creás. Las tandas y la foto son opcionales: también podés cargarlas después."
      onClose={() => { if (!pending) onClose(); }}
      busy={pending}
      footer={(
        <>
          <Button type="submit" form={formId} disabled={pending} aria-busy={pending}>{pending ? "Creando…" : created ? "Ir al evento" : "Crear evento"}</Button>
          <Button variant="ghost" onClick={onClose} disabled={pending}>Cancelar</Button>
        </>
      )}
    >
      <form id={formId} className="stack-lg" onSubmit={submit} noValidate aria-label="Nuevo evento">
        <Field label="Nombre del evento" name="title" data-autofocus autoComplete="off" />
        <Field label="Fecha y hora (Córdoba)" name="startsAt" type="datetime-local" />
        <VenueFields error={venueError} />
        <Field label="Descripción (opcional)" name="summary" multiline />
        <div className="field">
          <label htmlFor="new-event-img">Imagen del evento (opcional)</label>
          <div className="upl">
            <input ref={fileInput} id="new-event-img" className="sr-only" type="file" accept="image/jpeg,image/png,image/webp" disabled={!!created}
              onChange={(e) => { const f = e.target.files?.[0] ?? null; setFile(f); setPreview(f ? URL.createObjectURL(f) : null); }} />
            <div className="upl__thumb" aria-hidden={preview ? undefined : true}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {preview ? <img src={preview} alt="Vista previa de la imagen elegida" /> : <Icon name="image" width={28} height={28} />}
            </div>
            <div className="upl__info">
              <b className="upl__name">{file ? file.name : "Ninguna imagen elegida"}</b>
              <small>{file ? (file.size < 1024 * 1024 ? `${Math.max(1, Math.round(file.size / 1024))} KB` : `${(file.size / 1024 / 1024).toFixed(1)} MB`) : "JPG, PNG o WebP, hasta 5 MB"}</small>
            </div>
            <div className="upl__acts">
              <Button small variant="ghost" disabled={!!created} onClick={() => fileInput.current?.click()}>{file ? "Cambiar" : "Elegir imagen"}</Button>
              {file ? <Button small variant="ghost" disabled={!!created} aria-label="Quitar la imagen elegida" onClick={() => { setFile(null); setPreview(null); if (fileInput.current) fileInput.current.value = ""; }}>Quitar</Button> : null}
            </div>
          </div>
          <span className="hint">Si no subís una, se usa la foto de ejemplo del sitio.</span>
        </div>
        <fieldset className="newev__batches" disabled={!!created}>
          <legend>Tandas de entradas (opcional)</legend>
          {rows.length === 0 ? <p className="small mute">Sin tandas todavía: el evento se ve como «próximamente» hasta que cargues una.</p> : null}
          {rows.map((r, i) => (
            <div key={r.key} className="newev__batch">
              <div className="newev__bhead"><b>Tanda {i + 1}</b><Button small variant="ghost" aria-label={`Quitar la tanda ${i + 1}`} onClick={() => setRows((x) => x.filter((y) => y.key !== r.key))}>Quitar</Button></div>
              <div className="fgrid">
                <Field label="Nombre" value={r.name} onChange={(e) => setRow(r.key, { name: e.target.value })} autoComplete="off" />
                <Field label="Precio (ARS)" inputMode="decimal" value={r.price} onChange={(e) => setRow(r.key, { price: e.target.value })} />
                <Field label="Cupo (opcional)" type="number" min={0} value={r.quota} onChange={(e) => setRow(r.key, { quota: e.target.value })} hint="Vacío: sin límite de entradas." />
                <Field label="Vende hasta (opcional)" type="date" value={r.to} onChange={(e) => setRow(r.key, { to: e.target.value })} hint="Vale todo ese día. Después pasa a la tanda siguiente, si hay." />
              </div>
              <p className="small mute">{CLOSE_RULE}</p>
              <details className="newev__dates">
                <summary>Abre la venta en una fecha (opcional)</summary>
                <Field label="Vende desde" type="datetime-local" value={r.from} onChange={(e) => setRow(r.key, { from: e.target.value })} />
              </details>
            </div>
          ))}
          <div className="tools"><Button small variant="ghost" icon="plus" onClick={() => setRows((x) => [...x, { key: ++batchKey, name: `Tanda ${x.length + 1}`, price: "", quota: "", from: "", to: "" }])}>Agregar tanda</Button></div>
          {batchError ? <span className="err" role="alert"><Icon name="warn" />{batchError}</span> : null}
        </fieldset>
        {error ? <Alert kind="err">{error}</Alert> : null}
      </form>
    </Modal>
  );
}

/** Edición de un evento. El enlace público no se toca; el estado no existe: un evento está publicado hasta que se borra. */
export function EventForm({ event }: { event: AdminEvent }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [venueError, setVenueError] = useState<string | undefined>();
  const toast = useToast();

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const venue = readVenue(f);
    if (!venue) { setVenueError("Completá el nombre del salón y la localidad."); toast.warning("Completá el nombre del salón y la localidad.", { title: "Faltan datos del evento" }); return; }
    setVenueError(undefined);
    start(async () => {
      const res = await saveEventAction({
        id: event.id,
        title: String(f.get("title") ?? ""),
        summary: String(f.get("summary") ?? ""),
        startsAt: String(f.get("startsAt") ?? ""),
        venue,
        salesPaused: f.get("salesPaused") === "on",
      });
      if (!res.ok) { toast.error(res.error, { title: "No se pudo guardar el evento" }); return; }
      toast.success("Los datos del evento ya se ven en el sitio.", { title: "Evento guardado" });
      router.refresh();
    });
  }

  return (
      <section className="pnl" aria-labelledby="t-datos">
      <div className="pnl__head"><h2 className="pnl__title" id="t-datos">Datos del evento</h2></div>
      <form className="pnl__pad stack-lg" onSubmit={onSubmit} noValidate>
        <div className="fgrid">
          <Field label="Nombre del evento" name="title" defaultValue={event.title} />
          <Field label="Fecha y hora (Córdoba)" name="startsAt" type="datetime-local" defaultValue={isoToCordobaLocal(event.starts_at)} />
        </div>
        <Field label="Descripción" name="summary" multiline defaultValue={event.summary} />
        <VenueFields venue={event.venue} error={venueError} />
        <label className="check"><input type="checkbox" name="salesPaused" defaultChecked={event.sales_paused} /><span>Pausar la venta. Las entradas ya emitidas siguen funcionando.</span></label>
        <div className="tools">
          <Button type="submit" disabled={pending} aria-busy={pending}>{pending ? "Guardando…" : "Guardar cambios"}</Button>
          <Link prefetch={false} className="btn btn--ghost" href={`/eventos/${event.slug}`} target="_blank">Ver ficha pública</Link>
        </div>
      </form>
      </section>
  );
}

/**
 * Zona de peligro al final de la página (escritorio y teléfono): borrar el evento. Rojo solo acá, para lo que no se deshace;
 * la confirmación nombra lo que se pierde. Con ventas, la base lo impide y se explica.
 */
export function DeleteEvent({ event }: { event: { id: string; title: string } }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const toast = useToast();
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  function remove() {
    setError(null);
    start(async () => {
      const res = await deleteEventAction(event.id);
      if (!res.ok) { setError(res.error); toast.error(res.error, { title: "No se pudo borrar el evento" }); return; }
      toast.success(`«${event.title}» ya no está en el sitio.`, { title: "Evento borrado" });
      setOpen(false);
      router.replace("/admin/eventos");
      router.refresh();
    });
  }

  return (
    <section className="danger-zone" aria-labelledby="t-borrar">
      <div className="danger-zone__text">
        <h2 className="danger-zone__title" id="t-borrar"><Icon name="warn" width={20} height={20} />Borrar evento</h2>
        <p>Lo saca del sitio y borra sus tandas. <b>No se puede deshacer.</b> Si ya tiene pedidos o entradas no se puede borrar: en ese caso pausá la venta.</p>
      </div>
      <Button variant="danger" icon="trash" aria-haspopup="dialog" onClick={() => { setError(null); setOpen(true); }}>Borrar evento</Button>
      {open ? (
        <ConfirmDialog
          title={`¿Borrar «${event.title}»?`}
          confirmLabel="Borrar evento"
          onConfirm={remove}
          onClose={() => { if (!pending) setOpen(false); }}
          busy={pending}
          error={error}
          danger
        >
          <p>Se borra el evento y sus tandas, y deja de verse en el sitio. No se puede deshacer.</p>
        </ConfirmDialog>
      ) : null}
    </section>
  );
}

const when = (iso: string | null) => (iso ? new Intl.DateTimeFormat("es-AR", { timeZone: "America/Argentina/Cordoba", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date(iso)) + " h" : null);
const salesWindow = (b: AdminBatch) => {
  const from = when(b.sales_start);
  const to = b.sales_end ? dayFromSaleEnd(b.sales_end).split("-").reverse().join("/") : null; // el último día en que vale la tanda
  return from && to ? `Venta del ${from} hasta el ${to} inclusive` : from ? `Venta desde el ${from}` : to ? `Vende hasta el ${to} inclusive` : "Sin fecha de venta: siempre disponible";
};

/**
 * Tandas del evento: una fila por tanda (precio, cupo tomado, ventana de venta) y el formulario en una ventana emergente, para que
 * la página no se llene de formularios abiertos. Borrar pide confirmación y nombra la tanda.
 */
export function Batches({ eventId, batches }: { eventId: string; batches: AdminBatch[] }) {
  const router = useRouter();
  const [editing, setEditing] = useState<AdminBatch | "new" | null>(null);
  const [removing, setRemoving] = useState<AdminBatch | null>(null);
  const [removeError, setRemoveError] = useState<string | null>(null);
  const toast = useToast();
  const [pending, start] = useTransition();

  function remove() {
    if (!removing) return;
    const b = removing;
    setRemoveError(null);
    start(async () => {
      const res = await deleteBatchAction(b.id);
      if (!res.ok) { setRemoveError(res.error); toast.error(res.error, { title: "No se pudo borrar la tanda" }); return; }
      setRemoving(null);
      toast.success(`«${b.name}» se quitó del evento.`, { title: "Tanda borrada" });
      router.refresh();
    });
  }

  return (
    <section className="pnl" aria-labelledby="t-tandas">
      <div className="pnl__head">
        <h2 id="t-tandas" className="pnl__title">Tandas y cupos <span className="small mute">· {batches.length}</span></h2>
        <div className="pnl__actions"><Button small icon="arrow" aria-haspopup="dialog" onClick={() => setEditing("new")}>Agregar tanda</Button></div>
      </div>
      {batches.length === 0 ? <p className="pnl__pad mute">Todavía no hay tandas. Agregá la primera para empezar a vender.</p> : (
        <ul className="lrows">
          {batches.map((b) => (
            <li key={b.id} className="brow">
              <span className="brow__main">
                <b>{b.name}</b>
                <small>{salesWindow(b)}</small>
              </span>
              <b className="num brow__price">{formatArs(b.price_cents)}</b>
              <span className="brow__meter">{isUnlimited(b.quota) ? <small className="mute">Sin límite de cupo · {b.held} retenidas</small> : b.quota > 0 ? <Meter label="Retenidas" value={b.held} max={b.quota} /> : <small className="mute">Sin cupo</small>}</span>
              <span className="brow__actions">
                <Button small variant="ghost" aria-haspopup="dialog" aria-label={`Editar la tanda ${b.name}`} onClick={() => setEditing(b)}>Editar</Button>
                <Button small variant="ghost" aria-haspopup="dialog" aria-label={`Borrar la tanda ${b.name}`} onClick={() => { setRemoveError(null); setRemoving(b); }}>Borrar</Button>
              </span>
            </li>
          ))}
        </ul>
      )}

      {editing ? (
        <BatchModal
          key={editing === "new" ? "new" : editing.id}
          eventId={eventId}
          batch={editing === "new" ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={(title) => { setEditing(null); toast.success("Los cambios ya figuran en el evento.", { title }); router.refresh(); }}
        />
      ) : null}
      {removing ? (
        <ConfirmDialog
          title={`¿Borrar la tanda «${removing.name}»?`}
          confirmLabel="Borrar tanda"
          onConfirm={remove}
          onClose={() => { if (!pending) setRemoving(null); }}
          busy={pending}
          error={removeError}
        >
          <p>Se borra la tanda de {formatArs(removing.price_cents)} {isUnlimited(removing.quota) ? "sin límite de cupo" : `con cupo de ${removing.quota}`}. No se puede deshacer. Las entradas ya vendidas no se tocan; si la tanda tiene pedidos, el sistema no te deja borrarla.</p>
        </ConfirmDialog>
      ) : null}
    </section>
  );
}

function BatchModal({ eventId, batch, onClose, onSaved }: { eventId: string; batch: AdminBatch | null; onClose: () => void; onSaved: (text: string) => void }) {
  const toast = useToast();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const formId = "batch-form";

  function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setError(null);
    if (String(f.get("quota") ?? "").trim() === "" && !String(f.get("salesEnd") ?? "")) { setError("Cargá un cupo, una fecha de cierre o las dos: sin ninguno la tanda no se cerraría nunca."); toast.warning("Cargá un cupo, una fecha de cierre o las dos.", { title: "La tanda no tiene cierre" }); return; }
    start(async () => {
      const res = await saveBatchAction({
        eventId, id: batch?.id,
        name: String(f.get("name") ?? ""), price: String(f.get("price") ?? ""), quota: String(f.get("quota") ?? "").trim() === "" ? null : Number(f.get("quota")),
        salesStart: String(f.get("salesStart") ?? ""), salesEnd: String(f.get("salesEnd") ?? ""),
      });
      if (!res.ok) { setError(res.error); toast.error(res.error, { title: "No se pudo guardar la tanda" }); return; }
      onSaved(batch ? `Tanda «${String(f.get("name") ?? "").trim() || batch.name}» guardada` : "Tanda creada");
    });
  }

  return (
    <Modal
      size="md"
      dismissOnBackdrop={false}
      title={batch ? `Editar tanda · ${batch.name}` : "Agregar tanda"}
      lead={batch && !isUnlimited(batch.quota) && batch.quota > 0 ? <Meter label="Retenidas" value={batch.held} max={batch.quota} /> : undefined}
      onClose={() => { if (!pending) onClose(); }}
      busy={pending}
      footer={(
        <>
          <Button type="submit" form={formId} disabled={pending} aria-busy={pending}>{pending ? "Guardando…" : batch ? "Guardar tanda" : "Agregar tanda"}</Button>
          <Button variant="ghost" onClick={onClose} disabled={pending}>Cancelar</Button>
        </>
      )}
    >
      <form id={formId} className="stack-lg" onSubmit={save} noValidate aria-label={batch ? `Tanda ${batch.name}` : "Nueva tanda"}>
        <div className="fgrid">
          <Field label="Nombre" name="name" defaultValue={batch?.name ?? ""} />
          <Field label="Precio (ARS)" name="price" inputMode="decimal" defaultValue={batch ? String(batch.price_cents / 100) : ""} />
          <Field label="Cupo (opcional)" name="quota" type="number" min={0} defaultValue={batch && !isUnlimited(batch.quota) ? batch.quota : ""} hint={batch && !isUnlimited(batch.quota) ? `Vacío: sin límite. No puede ser menor a ${batch.held} (ya retenidas).` : "Vacío: sin límite de entradas."} />
          <Field label="Vende hasta (opcional)" name="salesEnd" type="date" defaultValue={batch?.sales_end ? dayFromSaleEnd(batch.sales_end) : ""} hint="Vale todo ese día. Después pasa a la tanda siguiente, si hay." />
        </div>
        <p className="small mute">{CLOSE_RULE}</p>
        <Field label="Vende desde (opcional)" name="salesStart" type="datetime-local" defaultValue={batch?.sales_start ? isoToCordobaLocal(batch.sales_start) : ""} />
        {error ? <Alert kind="err">{error}</Alert> : null}
      </form>
    </Modal>
  );
}
