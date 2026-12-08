"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { moveSlideAction, removeSlideAction, saveSlideAltAction } from "@/app/(staff)/admin/sitio/actions";
import { editableSlideAlt } from "@/lib/media-alt";
import { Field } from "./field";
import { Icon } from "./icons";
import { ConfirmDialog, Modal } from "./modal";
import { Button } from "./ui";

export interface Slide { position: number; src: string; alt: string }
type Msg = { ok: boolean; text: string } | null;
type Editing = { position: number; slide: Slide | null } | null;

/**
 * Carrusel de la portada en UNA sola grilla: cada imagen es una miniatura con sus acciones (editar, mover, quitar) y el último
 * casillero es «Agregar imagen» mientras haya lugar. Subir, reemplazar o corregir la descripción se hace en una ventana: la
 * página queda corta y sin formularios repetidos. El servidor reemplaza la imagen anterior y la borra (no hay biblioteca).
 */
export function HeroSlides({ slides, max, hint }: { slides: Slide[]; max: number; hint: string }) {
  const router = useRouter();
  const [editing, setEditing] = useState<Editing>(null);
  const [removing, setRemoving] = useState<number | null>(null);
  const [msg, setMsg] = useState<Msg>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const count = slides.length;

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
    <section className="stack" aria-labelledby="t-carrusel">
      <div className="slides__head">
        <h2 id="t-carrusel" className="h-ui">Imágenes del carrusel <span className="mute">· {count} de {max}</span></h2>
        <p className="small mute">{hint}</p>
      </div>
      {msg ? <div role="status" className="alert"><Icon name="ok" width={26} height={26} /><div>{msg.text}</div></div> : null}
      {error && removing === null ? <p role="alert" className="err"><Icon name="warn" />{error}</p> : null}
      <ul className="slides" aria-label="Imágenes del carrusel, en orden">
        {slides.map((s) => (
          <li key={s.position} className="slide" aria-label={`Imagen ${s.position}`}>
            <div className="slide__media">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={s.src} alt={s.alt} loading="lazy" />
              <span className="slide__n" aria-hidden="true">{s.position}</span>
            </div>
            <div className="slide__body">
              {editableSlideAlt(s.alt) ? <p className="slide__alt small" title={s.alt}>{s.alt}</p> : <p className="slide__alt small"><i>Sin descripción</i></p>}
              <div className="slide__acts">
                <Button small variant="ghost" icon="image" disabled={pending} aria-haspopup="dialog" aria-label={`Editar la imagen ${s.position}`}
                  onClick={() => { setMsg(null); setError(null); setEditing({ position: s.position, slide: s }); }}>Editar</Button>
                {s.position > 1 ? (
                  <button type="button" className="iconbtn" disabled={pending} aria-label={`Mover la imagen ${s.position} antes`} title="Mover antes"
                    onClick={() => run(() => moveSlideAction(s.position, -1))}><Icon name="back" /></button>
                ) : null}
                {s.position < count ? (
                  <button type="button" className="iconbtn" disabled={pending} aria-label={`Mover la imagen ${s.position} después`} title="Mover después"
                    onClick={() => run(() => moveSlideAction(s.position, 1))}><Icon name="arrow" /></button>
                ) : null}
                {count > 1 ? (
                  <button type="button" className="iconbtn" disabled={pending} aria-haspopup="dialog" aria-label={`Quitar la imagen ${s.position}`} title="Quitar"
                    onClick={() => { setMsg(null); setError(null); setRemoving(s.position); }}><Icon name="trash" /></button>
                ) : null}
              </div>
            </div>
          </li>
        ))}
        {count < max ? (
          <li className="slide slide--add">
            <button type="button" className="slide__addbtn" aria-haspopup="dialog" onClick={() => { setMsg(null); setError(null); setEditing({ position: count + 1, slide: null }); }}>
              <Icon name="plus" width={28} height={28} />
              <b>Agregar imagen</b>
              <small className="mute">Lugar {count + 1} de {max}</small>
            </button>
          </li>
        ) : null}
      </ul>
      {count >= max ? <p className="small mute">Ya están las {max} imágenes. Para cambiar una, editala o quitala primero.</p> : null}

      {editing ? (
        <SlideEditor key={editing.position} position={editing.position} slide={editing.slide} hint={hint}
          onClose={() => setEditing(null)}
          onDone={(text) => { setEditing(null); setMsg({ ok: true, text }); router.refresh(); }} />
      ) : null}
      {removing !== null ? (
        <ConfirmDialog danger title={`¿Quitar la imagen ${removing}?`} confirmLabel={`Quitar la imagen ${removing}`}
          onConfirm={() => run(() => removeSlideAction(removing), `Imagen ${removing} quitada.`)}
          onClose={() => { if (!pending) { setRemoving(null); setError(null); } }} busy={pending} error={error}>
          <p>Deja de verse en la portada del sitio y el archivo se borra. No se puede deshacer. Las demás imágenes se reordenan solas.</p>
        </ConfirmDialog>
      ) : null}
    </section>
  );
}

/** Ventana para agregar una imagen en un lugar libre, o reemplazar la de un lugar y/o corregir su descripción. */
function SlideEditor({ position, slide, hint, onClose, onDone }: {
  position: number; slide: Slide | null; hint: string; onClose: () => void; onDone: (text: string) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [alt, setAlt] = useState(slide ? editableSlideAlt(slide.alt) : "");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const urlRef = useRef<string | null>(null);
  useEffect(() => () => { if (urlRef.current) URL.revokeObjectURL(urlRef.current); }, []);

  function pick(f: File | null) {
    if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    urlRef.current = f ? URL.createObjectURL(f) : null;
    setFile(f); setPreview(urlRef.current); setError(null);
    if (!f && input.current) input.current.value = "";
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      if (!file) {
        if (!slide) { setError("Elegí la imagen."); return; }
        const res = await saveSlideAltAction(position, alt.trim());
        if (!res.ok) { setError(res.error ?? "No pudimos guardar."); return; }
        onDone("Descripción guardada.");
        return;
      }
      if (file.size > 5 * 1024 * 1024) { setError("La imagen pesa más de 5 MB. Comprimila o achicala antes de subirla."); return; }
      const body = new FormData();
      body.set("file", file); body.set("alt", alt.trim()); body.set("target", `slide:${position}`);
      const res = await fetch("/api/admin/imagen", { method: "POST", body });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) { setError(data.error ?? "No pudimos subir la imagen. Probá de nuevo."); return; }
      onDone(slide ? "Imagen reemplazada. El sitio ya muestra la nueva." : "Imagen agregada. El sitio ya la muestra.");
    } catch {
      setError("No hay conexión. Probá de nuevo cuando vuelva la señal.");
    } finally { setBusy(false); }
  }

  const shown = preview ?? slide?.src ?? null;
  const formId = `slide-form-${position}`;
  const action = !slide ? "Agregar imagen" : file ? "Reemplazar imagen" : "Guardar descripción";
  return (
    <Modal title={slide ? `Imagen ${position}` : `Agregar imagen ${position}`} onClose={onClose} busy={busy} dismissOnBackdrop={false}
      footer={<><Button type="submit" form={formId} disabled={busy}>{busy ? "Guardando…" : action}</Button><Button variant="ghost" disabled={busy} onClick={onClose}>Cancelar</Button></>}>
      <form id={formId} onSubmit={submit} className="stack" noValidate aria-label={slide ? `Editar la imagen ${position}` : `Agregar imagen ${position}`}>
        {error ? <div role="alert" className="alert"><Icon name="warn" width={26} height={26} /><div>{error}</div></div> : null}
        <figure className="imgbox">
          {shown ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={shown} alt={preview ? "Vista previa de la imagen nueva" : slide?.alt ?? ""} />
          ) : <div className="imgbox__empty mute">Elegí una foto para este lugar.</div>}
          {preview ? <figcaption className="small mute">Vista previa: todavía no se guardó.</figcaption> : null}
        </figure>
        <div className="field">
          <label htmlFor={`slide-file-${position}`}>{slide ? "Reemplazar por otra imagen" : "Subir imagen"}</label>
          <input ref={input} id={`slide-file-${position}`} className="sr-only" type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => pick(e.target.files?.[0] ?? null)} />
          <div className="upl">
            <div className="upl__info">
              <b className="upl__name">{file ? file.name : slide ? "Se mantiene la imagen actual" : "Ninguna imagen elegida"}</b>
              <small>{file ? (file.size < 1024 * 1024 ? `${Math.max(1, Math.round(file.size / 1024))} KB` : `${(file.size / 1024 / 1024).toFixed(1)} MB`) : "JPG, PNG o WebP, hasta 5 MB"}</small>
            </div>
            <div className="upl__acts">
              <Button small variant="ghost" onClick={() => input.current?.click()}>{file || slide ? "Cambiar" : "Elegir imagen"}</Button>
              {file ? <Button small variant="ghost" aria-label="Quitar la imagen elegida" onClick={() => pick(null)}>Quitar</Button> : null}
            </div>
          </div>
          <span className="hint">{hint}{slide ? " Al guardarla, reemplaza a la actual (la anterior se borra)." : ""}</span>
        </div>
        <Field label="Descripción de la imagen (opcional)" hint="Qué se ve en la foto. La leen los lectores de pantalla; si la dejás vacía, se usa una genérica." value={alt} maxLength={160} onChange={(e) => setAlt(e.target.value)} />
      </form>
    </Modal>
  );
}
