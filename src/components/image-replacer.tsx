"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition, type ReactNode } from "react";
import { Field } from "./field";
import { Icon } from "./icons";
import { Announce, type Outcome } from "./toast";
import { Button } from "./ui";

type Msg = Outcome;

/**
 * Reemplazo de UNA imagen (la portada o la foto de un evento): se ve la actual, se elige la nueva y la reemplaza.
 * No hay biblioteca ni varias imágenes para alternar: al subir la nueva, la anterior se borra (el servidor lo hace).
 * Sube por contenido real (JPG, PNG o WebP, hasta 5 MB) y exige una descripción para quienes usan lector de pantalla.
 */
export function ImageReplacer({
  title, target, currentSrc, currentAlt, hint, onSaveAlt, emptyNote, extra, noAlt = false,
}: {
  /** Sin campo de descripción (la foto de un evento usa el título como texto alternativo). */
  noAlt?: boolean;
  title: string;
  /** "hero", "slide:<1-3>" (carrusel de la portada) o "event:<id>": qué imagen reemplaza o agrega. */
  target: string;
  currentSrc: string | null;
  currentAlt: string;
  hint?: string;
  /** Si se pasa, permite corregir solo la descripción de la imagen actual sin subir otra. */
  onSaveAlt?: (alt: string) => Promise<{ ok: boolean; error?: string }>;
  emptyNote?: string;
  /** Acciones extra al pie de la tarjeta (p. ej. ordenar o quitar una imagen del carrusel). */
  extra?: ReactNode;
}) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [alt, setAlt] = useState(currentAlt);
  const [msg, setMsg] = useState<Msg>(null);
  // Si la imagen que muestra la tarjeta cambia (se reemplazó o se reordenó el carrusel), la descripción pasa a ser la de la nueva.
  // Se ajusta durante el render, sin volver a montar la tarjeta: así no se pierde el mensaje de confirmación.
  const [shownSrc, setShownSrc] = useState(currentSrc);
  if (shownSrc !== currentSrc) { setShownSrc(currentSrc); setAlt(currentAlt); }
  const [busy, setBusy] = useState(false);
  const [pending, start] = useTransition();

  // La vista previa de la imagen elegida: se crea al elegirla y se libera al cambiarla o al salir.
  const urlRef = useRef<string | null>(null);
  useEffect(() => () => { if (urlRef.current) URL.revokeObjectURL(urlRef.current); }, []);
  function pick(f: File | null) {
    if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    urlRef.current = f ? URL.createObjectURL(f) : null;
    setFile(f);
    setPreview(urlRef.current);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    if (!noAlt && alt.trim().length < 3) { setMsg({ ok: false, title: "Falta la descripción", kind: "warning", text: "Escribí una descripción de la imagen (al menos 3 caracteres): la leen los lectores de pantalla." }); return; }
    if (!file) {
      if (!onSaveAlt) { setMsg({ ok: false, title: "Falta elegir la imagen", kind: "warning", text: "Elegí la imagen nueva." }); return; }
      start(async () => {
        const res = await onSaveAlt(alt.trim());
        setMsg(res.ok ? { ok: true, title: "Descripción guardada", text: "El sitio ya muestra el texto nuevo." } : { ok: false, title: "No se pudo guardar la descripción", text: res.error ?? "No pudimos guardar." });
        if (res.ok) router.refresh();
      });
      return;
    }
    if (file.size > 5 * 1024 * 1024) { setMsg({ ok: false, title: "Imagen demasiado pesada", kind: "warning", text: "La imagen pesa más de 5 MB. Comprimila o achicala antes de subirla." }); return; }
    setBusy(true);
    try {
      const body = new FormData();
      body.set("file", file); body.set("alt", noAlt ? "" : alt.trim()); body.set("target", target);
      const res = await fetch("/api/admin/imagen", { method: "POST", body });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) { setMsg({ ok: false, title: "No se pudo subir la imagen", text: data.error ?? "No pudimos subir la imagen. Probá de nuevo." }); return; }
      setMsg({ ok: true, title: currentSrc ? "Imagen reemplazada" : "Imagen agregada", text: "El sitio ya muestra la imagen nueva." });
      pick(null);
      if (input.current) input.current.value = "";
      router.refresh();
    } catch {
      setMsg({ ok: false, title: "Sin conexión", text: "No hay conexión. Probá de nuevo cuando vuelva la señal." });
    } finally { setBusy(false); }
  }

  const shown = preview ?? currentSrc;
  return (
    <form onSubmit={submit} className="card stack" noValidate aria-label={title}>
      <h2 className="h-ui">{title}</h2>
      <Announce msg={msg} />
      <figure className="imgbox">
        {shown ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={shown} alt={preview ? "Vista previa de la imagen nueva" : currentAlt} />
        ) : <div className="imgbox__empty mute">{emptyNote ?? "Todavía no hay imagen."}</div>}
        <figcaption className="small mute">{preview ? "Vista previa: todavía no se guardó." : currentSrc ? "Imagen actual." : ""}</figcaption>
      </figure>
      <div className="field">
        <label htmlFor={`img-${target}`}>{currentSrc ? "Reemplazar por otra imagen" : "Subir imagen"}</label>
        <div className="upl upl--stack">
          <input ref={input} id={`img-${target}`} className="sr-only" type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => pick(e.target.files?.[0] ?? null)} />
          <div className="upl__thumb" aria-hidden="true">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {preview ? <img src={preview} alt="" /> : <Icon name="image" width={28} height={28} />}
          </div>
          <div className="upl__info">
            <b className="upl__name">{file ? file.name : "Ninguna imagen elegida"}</b>
            <small>{file ? (file.size < 1024 * 1024 ? `${Math.max(1, Math.round(file.size / 1024))} KB` : `${(file.size / 1024 / 1024).toFixed(1)} MB`) : "JPG, PNG o WebP, hasta 5 MB"}</small>
          </div>
          <div className="upl__acts">
            <Button small variant="ghost" onClick={() => input.current?.click()}>{file ? "Cambiar" : "Elegir imagen"}</Button>
            {file ? <Button small variant="ghost" aria-label="Quitar la imagen elegida" onClick={() => { pick(null); if (input.current) input.current.value = ""; }}>Quitar</Button> : null}
          </div>
        </div>
        <span className="hint">{hint ?? "JPG, PNG o WebP, hasta 5 MB."}{currentSrc ? " Al subirla, reemplaza a la actual (la anterior se borra)." : ""}</span>
      </div>
      {noAlt ? null : <Field label="Descripción de la imagen" hint="Qué se ve en la foto. La leen los lectores de pantalla." value={alt} maxLength={160} onChange={(e) => setAlt(e.target.value)} />}
      <div className="tools"><Button type="submit" disabled={busy || pending}>{busy ? "Subiendo…" : !currentSrc ? "Agregar imagen" : file ? "Reemplazar imagen" : onSaveAlt ? "Guardar descripción" : "Reemplazar imagen"}</Button>{extra}</div>
    </form>
  );
}
