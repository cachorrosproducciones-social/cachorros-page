"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { moveSponsorAction, removeSponsorAction } from "@/app/(staff)/admin/sponsors/actions";
import { MAX_SPONSOR_NAME, MAX_SPONSOR_URL, normalizeSponsorName, normalizeSponsorUrl, sponsorAlt, sponsorLinkLabel } from "@/lib/sponsors-shared";
import { Check, Field } from "./field";
import { Icon } from "./icons";
import { ConfirmDialog, Modal } from "./modal";
import { useToast } from "./toast";
import { Button } from "./ui";

export interface AdminSponsor { id: string; position: number; src: string | null; name: string | null; showName: boolean; url: string | null }
type Editing = { sponsor: AdminSponsor | null } | null;

const HINT = "Se muestra sobre fondo oscuro: usá la versión clara o a color del logo (uno negro no se ve), en PNG transparente, de al menos 400 px de ancho. JPG, PNG o WebP, hasta 5 MB.";
const NEEDS_ONE = "Cada sponsor necesita un logo o un nombre: cargá al menos uno de los dos.";
const label = (s: AdminSponsor) => s.name ?? `Sponsor ${s.position}`;

/**
 * Sponsors en UNA grilla (mismo patrón que el carrusel de la portada): cada logo es una ficha con su nombre, su enlace y sus
 * acciones (editar, mover, quitar); el último casillero es «Agregar sponsor». Los logos se ven sobre el mismo fondo oscuro que
 * en el sitio, para que quien administra vea cómo quedan. Alta y edición en una ventana: logo y nombre son opcionales, pero no
 * los dos vacíos (sin logo, el nombre se muestra como marca escrita).
 */
export function SponsorsAdmin({ sponsors, max }: { sponsors: AdminSponsor[]; max: number }) {
  const router = useRouter();
  const [editing, setEditing] = useState<Editing>(null);
  const [removing, setRemoving] = useState<AdminSponsor | null>(null);
  const toast = useToast();
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const count = sponsors.length;

  function run(fn: () => Promise<{ ok: boolean; error?: string }>, doneTitle: string, doneText: string, failTitle: string) {
    setError(null);
    start(async () => {
      const res = await fn();
      if (!res.ok) { const m = res.error ?? "No pudimos completar el cambio. Probá de nuevo."; setError(m); toast.error(m, { title: failTitle }); return; }
      setRemoving(null);
      toast.success(doneText, { title: doneTitle });
      router.refresh();
    });
  }
  const open = (sponsor: AdminSponsor | null) => { setError(null); setEditing({ sponsor }); };

  return (
    <section className="stack" aria-labelledby="t-sponsors">
      <div className="slides__head">
        <h2 id="t-sponsors" className="h-ui">Sponsors <span className="mute">· {count} de {max}</span></h2>
        <p className="small mute">{HINT}</p>
      </div>

      <ul className="slides slides--logos" aria-label="Sponsors, en el orden en que aparecen">
        {sponsors.map((s) => (
          <li key={s.id} className="slide" aria-label={label(s)}>
            <div className="slide__media slide__media--logo">
              {s.src ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={s.src} alt={sponsorAlt(s.name, s.url)} loading="lazy" />
              ) : <span className="slide__word">{s.name}</span>}
              <span className="slide__n" aria-hidden="true">{s.position}</span>
            </div>
            <div className="slide__body">
              <div className="sp-meta">
                <p className="sp-meta__name">
                  {s.name ? <b>{s.name}</b> : <i className="mute">Sin nombre</i>}
                </p>
                {s.name && s.src && !s.showName ? <p className="small mute">Nombre oculto en el sitio</p> : null}
                {!s.src ? <p className="small mute">Sin logo: se muestra el nombre</p> : null}
                <p className="sp-meta__link small">
                  {s.url ? <><Icon name="ext" aria-hidden="true" /><span title={s.url}>{sponsorLinkLabel(s.url)}</span></> : <span className="mute">Sin enlace</span>}
                </p>
              </div>
              <div className="slide__acts slide__acts--icons">
                <button type="button" className="iconbtn" disabled={pending} aria-haspopup="dialog" aria-label={`Editar ${label(s)}`} title="Editar" onClick={() => open(s)}><Icon name="edit" /></button>
                {s.position > 1 ? (
                  <button type="button" className="iconbtn" disabled={pending} aria-label={`Mover ${label(s)} antes`} title="Mover antes"
                    onClick={() => run(() => moveSponsorAction(s.id, -1), "Orden actualizado", `${label(s)} sube un lugar en la tira.`, "No se pudo mover el sponsor")}><Icon name="back" /></button>
                ) : <span className="slot" aria-hidden="true" />}
                {s.position < count ? (
                  <button type="button" className="iconbtn" disabled={pending} aria-label={`Mover ${label(s)} después`} title="Mover después"
                    onClick={() => run(() => moveSponsorAction(s.id, 1), "Orden actualizado", `${label(s)} baja un lugar en la tira.`, "No se pudo mover el sponsor")}><Icon name="arrow" /></button>
                ) : <span className="slot" aria-hidden="true" />}
                <button type="button" className="iconbtn" disabled={pending} aria-haspopup="dialog" aria-label={`Quitar ${label(s)}`} title="Quitar"
                  onClick={() => { setError(null); setRemoving(s); }}><Icon name="trash" /></button>
              </div>
            </div>
          </li>
        ))}
        {count < max ? (
          <li className="slide slide--add">
            <button type="button" className="slide__addbtn" aria-haspopup="dialog" onClick={() => open(null)}>
              <Icon name="plus" width={28} height={28} />
              <b>Agregar sponsor</b>
              <small className="mute">{count === 0 ? "Todavía no hay ninguno: la tira no se muestra" : `Lugar ${count + 1} de ${max}`}</small>
            </button>
          </li>
        ) : null}
      </ul>
      {count >= max ? <p className="small mute">Llegaste a los {max} sponsors. Para sumar otro, quitá uno primero.</p> : null}

      {editing ? (
        <SponsorEditor key={editing.sponsor?.id ?? "nuevo"} sponsor={editing.sponsor} next={count + 1}
          onClose={() => setEditing(null)}
          onDone={(title, text) => { setEditing(null); toast.success(text, { title }); router.refresh(); }} />
      ) : null}
      {removing ? (
        <ConfirmDialog danger title={`¿Quitar ${label(removing)}?`} confirmLabel="Quitar sponsor"
          onConfirm={() => run(() => removeSponsorAction(removing.id), "Sponsor quitado", `${label(removing)} ya no aparece en el sitio.`, "No se pudo quitar el sponsor")}
          onClose={() => { if (!pending) { setRemoving(null); setError(null); } }} busy={pending} error={error}>
          <p>Deja de verse en la página de inicio y su logo se borra. No se puede deshacer. Los demás se reordenan solos.</p>
        </ConfirmDialog>
      ) : null}
    </section>
  );
}

/** Ventana para agregar un sponsor o editar uno: logo y nombre (al menos uno de los dos), si el nombre se muestra y un único enlace. */
function SponsorEditor({ sponsor, next, onClose, onDone }: {
  sponsor: AdminSponsor | null; next: number; onClose: () => void; onDone: (title: string, text: string) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [removeImage, setRemoveImage] = useState(false); // quitar el logo actual al guardar
  const [name, setName] = useState(sponsor?.name ?? "");
  const [showName, setShowName] = useState(sponsor?.showName ?? true);
  const [url, setUrl] = useState(sponsor?.url ?? "");
  const [errors, setErrors] = useState<{ file?: string; name?: string; url?: string }>({});
  const toast = useToast();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const urlRef = useRef<string | null>(null);
  useEffect(() => () => { if (urlRef.current) URL.revokeObjectURL(urlRef.current); }, []);

  function pick(f: File | null) {
    if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    urlRef.current = f ? URL.createObjectURL(f) : null;
    setFile(f); setPreview(urlRef.current); setError(null); setErrors((e) => ({ ...e, file: undefined }));
    if (!f && input.current) input.current.value = "";
  }

  /** Valida el enlace y, si es válido, muestra la dirección completa que se va a guardar («instagram.com/x» → «https://instagram.com/x»). */
  function checkUrl() {
    const r = normalizeSponsorUrl(url);
    setErrors((e) => ({ ...e, url: r.ok ? undefined : r.error }));
    if (r.ok && r.url && r.url !== url.trim()) setUrl(r.url);
    return r;
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const n = normalizeSponsorName(name);
    const u = checkUrl();
    const next: typeof errors = {};
    const keepsLogo = !!file || (!!sponsor?.src && !removeImage);
    if (file && file.size > 5 * 1024 * 1024) next.file = "La imagen pesa más de 5 MB. Comprimila o achicala antes de subirla.";
    if (!n.ok) next.name = n.error;
    else if (!keepsLogo && !n.name) { next.name = NEEDS_ONE; next.file = NEEDS_ONE; }
    if (!u.ok) next.url = u.error;
    setErrors(next);
    if (next.file || next.name || next.url) { toast.warning(next.name ?? next.file ?? next.url ?? "Revisá los campos marcados.", { title: "Revisá el formulario" }); return; }

    setBusy(true);
    try {
      const body = new FormData();
      if (sponsor) body.set("id", sponsor.id);
      if (file) body.set("file", file);
      else if (removeImage) body.set("removeImage", "1");
      body.set("name", n.ok ? n.name ?? "" : "");
      body.set("showName", showName ? "1" : "0");
      body.set("url", u.ok ? u.url ?? "" : "");
      const res = await fetch("/api/admin/sponsor", { method: "POST", body });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) { const m = data.error ?? "No pudimos guardar el sponsor. Probá de nuevo."; setError(m); toast.error(m, { title: "No se pudo guardar el sponsor" }); return; }
      if (sponsor) onDone("Sponsor actualizado", "El sitio ya muestra los cambios."); else onDone("Sponsor agregado", "Ya aparece en la página de inicio.");
    } catch {
      setError("No hay conexión. Probá de nuevo cuando vuelva la señal."); toast.error("No hay conexión. Probá de nuevo cuando vuelva la señal.", { title: "Sin conexión" });
    } finally { setBusy(false); }
  }

  const shown = preview ?? (removeImage ? null : sponsor?.src ?? null);
  const formId = sponsor ? `sponsor-form-${sponsor.id}` : "sponsor-form-nuevo";
  const fileId = `${formId}-file`;
  const hasName = name.trim().length > 0;
  const nameAlways = !shown; // sin logo, el nombre es lo que se ve: siempre visible
  return (
    <Modal title={sponsor ? `Editar ${sponsor.name ?? `sponsor ${sponsor.position}`}` : `Agregar sponsor ${next}`} onClose={onClose} busy={busy} dismissOnBackdrop={false}
      footer={<><Button type="submit" form={formId} disabled={busy} aria-busy={busy}>{busy ? "Guardando…" : sponsor ? "Guardar cambios" : "Agregar sponsor"}</Button><Button variant="ghost" disabled={busy} onClick={onClose}>Cancelar</Button></>}>
      <form id={formId} onSubmit={submit} className="stack" noValidate aria-label={sponsor ? "Editar sponsor" : "Agregar sponsor"}>
        {error ? <div role="alert" className="alert"><Icon name="warn" width={26} height={26} /><div>{error}</div></div> : null}

        {/* Vista previa tal como se ve en el sitio: logo contenido sobre fondo oscuro con el nombre debajo si corresponde, o solo el nombre. */}
        <figure className="sp-preview" aria-label="Vista previa en el sitio">
          <div className="sp-preview__card">
            {shown ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={shown} alt={preview ? "Vista previa del logo nuevo" : sponsorAlt(sponsor?.name, sponsor?.url)} />
            ) : hasName ? <span className="sp-preview__word">{name.trim()}</span> : <span className="sp-preview__empty">Logo o nombre del sponsor</span>}
            {shown && hasName && showName ? <span className="sp-preview__name">{name.trim()}</span> : null}
          </div>
          <figcaption className="small mute">{preview ? "Vista previa: todavía no se guardó." : "Así se ve en la tira de la página de inicio."}</figcaption>
        </figure>

        <div className="field">
          <label htmlFor={fileId}>{sponsor?.src && !removeImage ? "Logo (podés reemplazarlo o quitarlo)" : "Logo (opcional si cargás el nombre)"}</label>
          <input ref={input} id={fileId} className="sr-only" type="file" accept="image/jpeg,image/png,image/webp"
            aria-describedby={`${fileId}-h${errors.file ? ` ${fileId}-e` : ""}`} aria-invalid={errors.file ? true : undefined}
            onChange={(e) => pick(e.target.files?.[0] ?? null)} />
          <div className="upl">
            <div className="upl__info">
              <b className="upl__name">{file ? file.name : sponsor?.src && !removeImage ? "Se mantiene el logo actual" : removeImage ? "Se quita el logo al guardar" : "Sin logo"}</b>
              <small>{file ? (file.size < 1024 * 1024 ? `${Math.max(1, Math.round(file.size / 1024))} KB` : `${(file.size / 1024 / 1024).toFixed(1)} MB`) : "JPG, PNG o WebP, hasta 5 MB"}</small>
            </div>
            <div className="upl__acts">
              <Button small variant="ghost" onClick={() => input.current?.click()}>{file || (sponsor?.src && !removeImage) ? "Cambiar" : "Elegir logo"}</Button>
              {file ? <Button small variant="ghost" aria-label="Quitar el logo elegido" onClick={() => pick(null)}>Quitar</Button> : null}
              {!file && sponsor?.src && !removeImage ? <Button small variant="ghost" aria-label="Quitar el logo actual" onClick={() => { setRemoveImage(true); setErrors((x) => ({ ...x, file: undefined })); }}>Quitar logo</Button> : null}
              {!file && removeImage ? <Button small variant="ghost" onClick={() => setRemoveImage(false)}>Conservar logo</Button> : null}
            </div>
          </div>
          <span id={`${fileId}-h`} className="hint">{HINT}{sponsor?.src ? " Si lo reemplazás o lo quitás, el anterior se borra." : ""}</span>
          {errors.file ? <span id={`${fileId}-e`} className="err"><Icon name="warn" />{errors.file}</span> : null}
        </div>

        <Field label="Nombre (opcional si cargás el logo)" hint="Sin logo, el nombre se muestra como marca escrita. Si el logo ya trae el nombre, podés dejarlo vacío o cargarlo y ocultarlo: igual lo leen los lectores de pantalla."
          value={name} maxLength={MAX_SPONSOR_NAME} autoComplete="off" error={errors.name}
          onChange={(e) => { setName(e.target.value); setErrors((x) => ({ ...x, name: undefined, file: x.file === NEEDS_ONE ? undefined : x.file })); }} />
        <Check checked={hasName && (showName || nameAlways)} disabled={!hasName || nameAlways} onChange={(e) => setShowName(e.target.checked)}>
          Mostrar el nombre debajo del logo{!hasName ? <span className="mute"> (escribí un nombre primero)</span> : nameAlways ? <span className="mute"> (sin logo, el nombre se muestra siempre)</span> : null}
        </Check>
        <Field label="Enlace (opcional)" hint="Su página web o red social. Al tocar el logo se abre en otra pestaña. Si no tiene, dejalo vacío."
          type="url" inputMode="url" placeholder="https://www.instagram.com/marca" value={url} maxLength={MAX_SPONSOR_URL} autoComplete="off" spellCheck={false} error={errors.url}
          onChange={(e) => { setUrl(e.target.value); setErrors((x) => ({ ...x, url: undefined })); }} onBlur={() => { if (url.trim()) checkUrl(); }} />
      </form>
    </Modal>
  );
}
