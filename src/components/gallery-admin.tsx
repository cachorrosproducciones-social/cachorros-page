"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { moveGalleryItemAction, removeGalleryItemAction, saveGalleryItemAction } from "@/app/(staff)/admin/galeria/actions";
import { MediaError, prepareMedia } from "@/lib/gallery-client";
import { GALLERY_BUCKET } from "@/lib/gallery-shared";
import { createClient } from "@/lib/supabase/browser";
import { Field } from "./field";
import { Icon } from "./icons";
import { ConfirmDialog, Modal } from "./modal";
import { Button } from "./ui";

export interface AdminGalleryItem { id: string; n: number; kind: "image" | "video"; thumb: string; src: string; width: number; height: number; alt: string; eventId: string | null }
export interface EventOption { id: string; label: string }
type Msg = { ok: boolean; text: string } | null;

/**
 * Galería en el panel: grilla de miniaturas numeradas (el número es el lugar en el sitio) con sus acciones, y un primer casillero
 * «Agregar fotos y videos» que abre la ventana de subida (varios archivos a la vez). Editar la descripción o la edición, y quitar,
 * se hace en ventanas. El orden se cambia de a un lugar.
 */
export function GalleryAdmin({ items, total, events }: { items: AdminGalleryItem[]; total: number; events: EventOption[] }) {
  const router = useRouter();
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<AdminGalleryItem | null>(null);
  const [removing, setRemoving] = useState<AdminGalleryItem | null>(null);
  const [msg, setMsg] = useState<Msg>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const eventName = (id: string | null) => (id ? events.find((e) => e.id === id)?.label ?? null : null);
  const kindLabel = (it: AdminGalleryItem) => (it.kind === "video" ? "el video" : "la foto");

  function run(fn: () => Promise<{ ok: boolean; error?: string }>, done?: string) {
    setError(null); setMsg(null);
    start(async () => {
      const res = await fn();
      if (!res.ok) { setError(res.error ?? "No pudimos completar el cambio. Probá de nuevo."); return; }
      setRemoving(null);
      if (done) setMsg({ ok: true, text: done });
      router.refresh();
    });
  }

  return (
    <section className="stack" aria-labelledby="t-galeria-admin">
      <div className="slides__head">
        <h2 id="t-galeria-admin" className="h-ui">Fotos y videos <span className="mute">· {total}</span></h2>
        <p className="small mute">Fotos JPG, PNG o WebP (se achican solas). Videos MP4 o WebM de hasta 60 segundos y 50 MB; mejor en 720p y sin sonido importante (en el sitio se ven sin audio).</p>
      </div>
      {msg ? <div role="status" className="alert"><Icon name="ok" width={26} height={26} /><div>{msg.text}</div></div> : null}
      {error && !removing ? <p role="alert" className="err"><Icon name="warn" />{error}</p> : null}
      <ul className="slides slides--gallery" aria-label="Fotos y videos de la galería, en orden">
        <li className="slide slide--add">
          <button type="button" className="slide__addbtn" aria-haspopup="dialog" onClick={() => { setMsg(null); setError(null); setAdding(true); }}>
            <Icon name="plus" width={28} height={28} />
            <b>Agregar fotos y videos</b>
            <small className="mute">Podés elegir varios a la vez</small>
          </button>
        </li>
        {items.map((it) => {
          const ev = eventName(it.eventId);
          return (
            <li key={it.id} className="slide" aria-label={`${it.kind === "video" ? "Video" : "Foto"} ${it.n}`}>
              <div className="slide__media">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={it.thumb} alt={it.alt || (it.kind === "video" ? "Cuadro del video" : "Foto de la galería")} loading="lazy" />
                <span className="slide__n" aria-hidden="true">{it.n}</span>
                {it.kind === "video" ? <span className="slide__kind"><Icon name="play" width={14} height={14} />Video</span> : null}
              </div>
              <div className="slide__body">
                <p className="slide__alt small">{it.alt || <i>Sin descripción</i>}{ev ? <><br /><span className="mute">{ev}</span></> : null}</p>
                <div className="slide__acts slide__acts--icons">
                  <button type="button" className="iconbtn" disabled={pending} aria-haspopup="dialog" aria-label={`Editar ${kindLabel(it)} ${it.n}`} title="Editar descripción y edición"
                    onClick={() => { setMsg(null); setError(null); setEditing(it); }}><Icon name="edit" /></button>
                  {it.n > 1 ? (
                    <button type="button" className="iconbtn" disabled={pending} aria-label={`Mover ${kindLabel(it)} ${it.n} antes`} title="Mover antes"
                      onClick={() => run(() => moveGalleryItemAction(it.id, -1))}><Icon name="back" /></button>
                  ) : null}
                  {it.n < total ? (
                    <button type="button" className="iconbtn" disabled={pending} aria-label={`Mover ${kindLabel(it)} ${it.n} después`} title="Mover después"
                      onClick={() => run(() => moveGalleryItemAction(it.id, 1))}><Icon name="arrow" /></button>
                  ) : null}
                  <button type="button" className="iconbtn" disabled={pending} aria-haspopup="dialog" aria-label={`Quitar ${kindLabel(it)} ${it.n}`} title="Quitar"
                    onClick={() => { setMsg(null); setError(null); setRemoving(it); }}><Icon name="trash" /></button>
                </div>
              </div>
            </li>
          );
        })}
      </ul>
      {total === 0 ? <p className="small mute">Todavía no hay fotos ni videos: mientras tanto, el sitio muestra la foto de cada edición finalizada.</p> : null}

      {adding ? (
        <Uploader events={events} onClose={(done) => { setAdding(false); if (done > 0) { setMsg({ ok: true, text: done === 1 ? "Se agregó 1 pieza. El sitio ya la muestra." : `Se agregaron ${done} piezas. El sitio ya las muestra.` }); router.refresh(); } }} />
      ) : null}
      {editing ? (
        <ItemEditor item={editing} events={events} onClose={() => setEditing(null)}
          onDone={() => { setEditing(null); setMsg({ ok: true, text: "Cambios guardados." }); router.refresh(); }} />
      ) : null}
      {removing ? (
        <ConfirmDialog danger title={`¿Quitar ${kindLabel(removing)} ${removing.n}?`} confirmLabel={`Quitar ${kindLabel(removing)} ${removing.n}`}
          onConfirm={() => run(() => removeGalleryItemAction(removing.id), `${removing.kind === "video" ? "Video" : "Foto"} ${removing.n} quitado de la galería.`)}
          onClose={() => { if (!pending) { setRemoving(null); setError(null); } }} busy={pending} error={error}>
          <p>Deja de verse en el sitio y el archivo se borra. No se puede deshacer.</p>
        </ConfirmDialog>
      ) : null}
    </section>
  );
}

function EventSelect({ id, value, onChange, events }: { id: string; value: string; onChange: (v: string) => void; events: EventOption[] }) {
  return (
    <div className="field">
      <label htmlFor={id}>Edición (opcional)</label>
      <select id={id} className="input" value={value} onChange={(e) => onChange(e.target.value)} aria-describedby={`${id}-h`}>
        <option value="">Sin edición</option>
        {events.map((e) => <option key={e.id} value={e.id}>{e.label}</option>)}
      </select>
      <span id={`${id}-h`} className="hint">Si la elegís, en el sitio se muestra el nombre y el mes de esa noche (solo si el evento está publicado).</span>
    </div>
  );
}

type Row = { name: string; state: "espera" | "preparando" | "subiendo" | "listo" | "error"; error?: string };
const STATE_TEXT: Record<Row["state"], string> = { espera: "En espera", preparando: "Preparando…", subiendo: "Subiendo…", listo: "Listo", error: "No se subió" };

async function uploadOne(file: File, eventId: string, onUpload: () => void): Promise<void> {
  const media = await prepareMedia(file);
  onUpload();
  const prep = await fetch("/api/admin/galeria/preparar", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ kind: media.kind, mime: media.mime, size: media.file.size }),
  });
  const slots = (await prep.json().catch(() => ({}))) as { error?: string; file?: { path: string; token: string }; poster?: { path: string; token: string } | null };
  if (!prep.ok || !slots.file) throw new MediaError(slots.error ?? "No pudimos preparar la subida. Probá de nuevo.");
  const storage = createClient("staff").storage.from(GALLERY_BUCKET);
  const up = await storage.uploadToSignedUrl(slots.file.path, slots.file.token, media.file, { contentType: media.mime, cacheControl: "31536000" });
  if (up.error) throw new MediaError("No pudimos subir el archivo. Revisá la conexión y probá de nuevo.");
  if (media.poster && slots.poster) {
    const p = await storage.uploadToSignedUrl(slots.poster.path, slots.poster.token, media.poster, { contentType: "image/jpeg", cacheControl: "31536000" });
    if (p.error) throw new MediaError("No pudimos subir el cuadro del video. Probá de nuevo.");
  }
  const reg = await fetch("/api/admin/galeria", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ kind: media.kind, path: slots.file.path, poster: slots.poster?.path ?? null, width: media.width, height: media.height, alt: "", eventId: eventId || null }),
  });
  const done = (await reg.json().catch(() => ({}))) as { error?: string };
  if (!reg.ok) throw new MediaError(done.error ?? "No pudimos guardar el archivo. Probá de nuevo.");
}

/** Ventana de subida: varios archivos, uno detrás de otro, con el estado de cada uno. Lo que falla no frena a los demás. */
function Uploader({ events, onClose }: { events: EventOption[]; onClose: (done: number) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [files, setFiles] = useState<File[]>([]);
  const [rows, setRows] = useState<Row[]>([]);
  const [eventId, setEventId] = useState("");
  const [busy, setBusy] = useState(false);
  const [ran, setRan] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const done = rows.filter((r) => r.state === "listo").length;
  const finished = ran && !busy;

  function pick(list: FileList | null) {
    const chosen = Array.from(list ?? []).slice(0, 30);
    setFiles(chosen); setRows(chosen.map((f) => ({ name: f.name, state: "espera" }))); setError(null);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!files.length) { setError("Elegí al menos una foto o un video."); return; }
    setBusy(true); setRan(true); setError(null);
    const set = (i: number, patch: Partial<Row>) => setRows((rs) => rs.map((r, j) => (j === i ? { ...r, ...patch } : r)));
    for (let i = 0; i < files.length; i++) {
      set(i, { state: "preparando" });
      try {
        await uploadOne(files[i]!, eventId, () => set(i, { state: "subiendo" }));
        set(i, { state: "listo" });
      } catch (err) {
        set(i, { state: "error", error: err instanceof MediaError ? err.message : "No hay conexión. Probá de nuevo cuando vuelva la señal." });
      }
    }
    setFiles([]);
    setBusy(false);
  }

  return (
    <Modal title="Agregar fotos y videos" onClose={() => onClose(done)} busy={busy} dismissOnBackdrop={false}
      footer={finished
        ? <Button onClick={() => onClose(done)}>Listo</Button>
        : <><Button type="submit" form="gal-upload" disabled={busy || !files.length}>{busy ? "Subiendo…" : files.length > 1 ? `Subir ${files.length} archivos` : "Subir"}</Button><Button variant="ghost" disabled={busy} onClick={() => onClose(done)}>Cancelar</Button></>}>
      <form id="gal-upload" onSubmit={submit} className="stack" noValidate aria-label="Agregar fotos y videos">
        {error ? <div role="alert" className="alert"><Icon name="warn" width={26} height={26} /><div>{error}</div></div> : null}
        <div className="field">
          <label htmlFor="gal-files">Fotos y videos</label>
          <input ref={input} id="gal-files" className="sr-only" type="file" multiple accept="image/jpeg,image/png,image/webp,video/mp4,video/webm,.mp4,.webm" disabled={busy || finished} onChange={(e) => pick(e.target.files)} />
          <div className="upl">
            <div className="upl__info">
              <b className="upl__name">{rows.length ? `${rows.length} ${rows.length === 1 ? "archivo elegido" : "archivos elegidos"}` : "Ningún archivo elegido"}</b>
              <small>Hasta 30 por vez. No cierres esta ventana mientras suben.</small>
            </div>
            {!finished ? <div className="upl__acts"><Button small variant="ghost" disabled={busy} onClick={() => input.current?.click()}>{rows.length ? "Cambiar" : "Elegir archivos"}</Button></div> : null}
          </div>
        </div>
        {!finished ? <EventSelect id="gal-event" value={eventId} onChange={setEventId} events={events} /> : null}
        {rows.length ? (
          <ol className="gup" aria-live="polite" aria-label="Estado de cada archivo">
            {rows.map((r, i) => (
              <li key={`${r.name}-${i}`} className={`gup__row gup__row--${r.state}`}>
                <span className="gup__name">{r.name}</span>
                <span className="gup__state">{r.state === "listo" ? <Icon name="ok" width={16} height={16} /> : r.state === "error" ? <Icon name="warn" width={16} height={16} /> : null}{STATE_TEXT[r.state]}</span>
                {r.error ? <span className="gup__err small">{r.error}</span> : null}
              </li>
            ))}
          </ol>
        ) : null}
        {finished ? <p className="small mute">{done === rows.length ? "Se subió todo." : `Se subieron ${done} de ${rows.length}. Los que fallaron podés volver a intentarlos.`} La descripción de cada pieza se agrega con «Editar».</p> : null}
      </form>
    </Modal>
  );
}

/** Ventana para corregir la descripción y la edición de una pieza. */
function ItemEditor({ item, events, onClose, onDone }: { item: AdminGalleryItem; events: EventOption[]; onClose: () => void; onDone: () => void }) {
  const [alt, setAlt] = useState(item.alt);
  const [eventId, setEventId] = useState(item.eventId ?? "");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const label = item.kind === "video" ? `Video ${item.n}` : `Foto ${item.n}`;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setError(null);
    try {
      const res = await saveGalleryItemAction(item.id, alt.trim(), eventId || null);
      if (!res.ok) { setError(res.error); return; }
      onDone();
    } catch { setError("No hay conexión. Probá de nuevo cuando vuelva la señal."); }
    finally { setBusy(false); }
  }

  return (
    <Modal title={label} onClose={onClose} busy={busy} dismissOnBackdrop={false}
      footer={<><Button type="submit" form="gal-edit" disabled={busy}>{busy ? "Guardando…" : "Guardar"}</Button><Button variant="ghost" disabled={busy} onClick={onClose}>Cancelar</Button></>}>
      <form id="gal-edit" onSubmit={submit} className="stack" noValidate aria-label={`Editar ${label.toLowerCase()}`}>
        {error ? <div role="alert" className="alert"><Icon name="warn" width={26} height={26} /><div>{error}</div></div> : null}
        <figure className="imgbox imgbox--free">
          {item.kind === "video"
            ? <video src={item.src} poster={item.thumb} controls muted playsInline preload="none" style={{ aspectRatio: `${item.width} / ${item.height}` }} />
            // eslint-disable-next-line @next/next/no-img-element
            : <img src={item.src} alt={item.alt || "Foto de la galería"} style={{ aspectRatio: `${item.width} / ${item.height}` }} />}
        </figure>
        <Field label="Descripción (opcional)" hint="Qué se ve. La leen los lectores de pantalla; si la dejás vacía, se usa una genérica." value={alt} maxLength={160} onChange={(e) => setAlt(e.target.value)} />
        <EventSelect id="gal-edit-event" value={eventId} onChange={setEventId} events={events} />
      </form>
    </Modal>
  );
}
