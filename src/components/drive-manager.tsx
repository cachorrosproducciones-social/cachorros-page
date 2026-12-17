"use client";

import { useRouter } from "next/navigation";
import { useId, useRef, useState } from "react";
import { checkUpload, cleanName, UPLOAD_MIME } from "@/lib/drive/rules";
import { uploadResumable } from "@/lib/drive/upload-client";
import { Icon } from "./icons";
import { Modal } from "./modal";
import { useToast } from "./toast";
import { Button } from "./ui";

interface Progress { name: string; pct: number; state: "pendiente" | "subiendo" | "listo" | "error"; error?: string }
type Folder = { id: string; name: string };
const NEW = "__nueva";

async function post(url: string, body: unknown) {
  const r = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const data = (await r.json().catch(() => ({}))) as { error?: string; uploadUrl?: string; id?: string };
  if (!r.ok) throw new Error(data.error ?? "No se pudo completar.");
  return data;
}

/**
 * «Subir fotos y videos»: una ventana donde se elige la carpeta de evento (existente o nueva) y los archivos.
 * Nada se crea ni se sube hasta tocar «Guardar»; sin carpeta no se puede guardar, así que no quedan archivos sueltos ni carpetas vacías.
 */
export function DriveManager({ rootId, events }: { rootId: string; events: Folder[] }) {
  const router = useRouter();
  const toast = useToast();
  const formId = useId();
  const picker = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [dest, setDest] = useState("");
  const [newName, setNewName] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [items, setItems] = useState<Progress[]>([]);
  const [saving, setSaving] = useState(false);
  const [done, setDone] = useState<"ok" | "parcial" | null>(null);
  const [error, setError] = useState<string | null>(null);
  // Carpeta creada en este intento: si hay que reintentar, se reutiliza en vez de crear otra.
  const [created, setCreated] = useState<Folder | null>(null);
  const [saved, setSaved] = useState<string | null>(null);

  const nameOk = dest !== NEW || created !== null || cleanName(newName) !== null;
  const canSave = !saving && done !== "ok" && files.length > 0 && dest !== "" && nameOk;

  function close() {
    if (saving) return;
    const refresh = done !== null || created !== null;
    setOpen(false); setDest(""); setNewName(""); setFiles([]); setItems([]); setDone(null); setError(null); setCreated(null);
    if (refresh) router.refresh();
  }

  function pick(list: FileList | null) {
    const chosen = Array.from(list ?? []);
    if (picker.current) picker.current.value = "";
    const bad = chosen.map((f) => checkUpload({ name: f.name, mimeType: f.type, size: f.size })).find((c) => !c.ok);
    setError(bad && !bad.ok ? bad.error : null);
    if (bad && !bad.ok) toast.warning(bad.error, { title: "Archivo no permitido" });
    setFiles(chosen.filter((f) => checkUpload({ name: f.name, mimeType: f.type, size: f.size }).ok));
  }

  async function save() {
    if (!canSave) return;
    setSaving(true); setError(null); setDone(null);
    const patch = (i: number, p: Partial<Progress>) => setItems((all) => all.map((it, k) => (k === i ? { ...it, ...p } : it)));
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    try {
      // 1) La carpeta: la elegida, o se crea ahora (recién al guardar).
      let target = dest, targetName = events.find((f) => f.id === dest)?.name ?? "";
      if (dest === NEW) {
        if (created) { target = created.id; targetName = created.name; }
        else {
          const name = cleanName(newName)!;
          const made = await post("/api/admin/drive/folders", { name, parentId: rootId });
          if (!made.id) throw new Error("Drive no devolvió la carpeta creada.");
          setCreated({ id: made.id, name });
          target = made.id; targetName = name;
        }
      }
      // 2) Los archivos, uno por uno, dentro de esa carpeta.
      setItems(files.map((f) => ({ name: f.name, pct: 0, state: "pendiente" })));
      const failed: File[] = [];
      for (const [i, file] of files.entries()) {
        try {
          patch(i, { state: "subiendo" });
          const { uploadUrl } = await post("/api/admin/drive/upload", { name: file.name, mimeType: file.type, size: file.size, parentId: target });
          await uploadResumable(uploadUrl!, file, (n) => patch(i, { pct: Math.floor((n / file.size) * 100) }));
          patch(i, { pct: 100, state: "listo" });
        } catch (err) {
          failed.push(file);
          patch(i, { state: "error", error: (err as Error).message });
        }
      }
      setSaved(targetName);
      const okN = files.length - failed.length;
      if (failed.length === 0) { setDone("ok"); toast.success(`${okN} ${okN === 1 ? "archivo guardado" : "archivos guardados"} en «${targetName}».`, { title: "Subida completa" }); }
      else { setFiles(failed); setDone("parcial"); toast.warning(`Se guardaron ${okN} en «${targetName}», pero ${failed.length} no se pudieron subir. Podés reintentarlos.`, { title: "Subida incompleta" }); }
    } catch (err) {
      setError((err as Error).message);
      toast.error((err as Error).message, { title: "No se pudo subir a Drive" });
    } finally {
      window.removeEventListener("beforeunload", warn);
      setSaving(false);
    }
  }

  const okCount = items.filter((i) => i.state === "listo").length;

  return (
    <div className="card stack">
      <h2 className="h-ui">Subir fotos y videos</h2>
      <p className="mute">Los archivos se guardan siempre dentro de una carpeta de evento: elegila o creá una nueva al subir.</p>
      <div><Button icon="up" onClick={() => setOpen(true)}>Subir fotos y videos</Button></div>

      {open ? (
        <Modal
          title="Subir fotos y videos"
          lead="Elegí la carpeta del evento y los archivos. Recién al guardar se crea la carpeta (si es nueva) y se suben."
          size="md" busy={saving} dismissOnBackdrop={false} onClose={close}
          footer={done === "ok" ? (
            <Button onClick={close}>Listo</Button>
          ) : (
            <>
              <Button type="submit" form={formId} disabled={!canSave}>{saving ? "Guardando…" : done === "parcial" ? "Reintentar los que fallaron" : "Guardar"}</Button>
              <Button variant="ghost" onClick={close} disabled={saving}>{done === "parcial" ? "Cerrar" : "Cancelar"}</Button>
            </>
          )}
        >
          <form id={formId} className="stack" noValidate aria-label="Subir archivos a Drive" onSubmit={(e) => { e.preventDefault(); void save(); }}>
            <div className="field">
              <label htmlFor="drv-dest">Carpeta del evento</label>
              <select id="drv-dest" className="input" value={created ? NEW : dest} disabled={saving || done !== null || created !== null} onChange={(e) => setDest(e.target.value)} required>
                <option value="">Elegí una carpeta…</option>
                {events.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                <option value={NEW}>{created ? created.name : "Crear una carpeta nueva…"}</option>
              </select>
            </div>
            {dest === NEW && !created ? (
              <div className="field">
                <label htmlFor="drv-dest-new">Nombre de la carpeta nueva</label>
                <input id="drv-dest-new" className="input" value={newName} maxLength={120} disabled={saving} onChange={(e) => setNewName(e.target.value)} autoComplete="off" />
                <p className="hint">Por ejemplo «CS0001 · Noche de Salsa». Si el nombre incluye el título del evento, la galería lo asocia a esa noche.</p>
              </div>
            ) : null}

            <div className="field pick">
              <input ref={picker} id="drv-files" className="sr-only" type="file" multiple accept={UPLOAD_MIME.join(",")} disabled={saving || done === "ok"} onChange={(e) => pick(e.currentTarget.files)} />
              <label className="filedrop" htmlFor="drv-files">
                <Icon name="up" width={24} height={24} />
                <b>{files.length ? `${files.length} ${files.length === 1 ? "archivo elegido" : "archivos elegidos"}` : "Elegir archivos"}</b>
                <small>JPG, PNG, WebP, HEIC, MP4, MOV o WebM, hasta 5 GB cada uno</small>
              </label>
            </div>

            {items.length ? (
              <ul className="drv-up" aria-live="polite">
                {items.map((it, i) => (
                  <li key={`${it.name}-${i}`}>
                    <span>{it.name}</span>
                    <progress max={100} value={it.pct} aria-label={`Avance de ${it.name}`} />
                    <span className={`small ${it.state === "error" ? "err" : "mute"}`}>{it.state === "listo" ? "Subido" : it.state === "error" ? it.error : it.state === "pendiente" ? "En espera" : `${it.pct} %`}</span>
                  </li>
                ))}
              </ul>
            ) : files.length ? (
              <ul className="drv-up">{files.map((f, i) => <li key={`${f.name}-${i}`}><span>{f.name}</span></li>)}</ul>
            ) : null}

            {saving ? <div className="alert alert--soft" role="status"><Icon name="up" /><div>Subiendo a «{saved ?? (dest === NEW ? newName.trim() : events.find((f) => f.id === dest)?.name)}». No cierres esta pestaña.</div></div> : null}
            {error ? <div className="alert" role="alert"><Icon name="warn" /><div>{error}</div></div> : null}
            {done === "ok" ? <div className="alert alert--soft" role="status"><Icon name="ok" /><div>Listo: {okCount} {okCount === 1 ? "archivo guardado" : "archivos guardados"} en «{saved}».</div></div> : null}
            {done === "parcial" ? <div className="alert" role="alert"><Icon name="warn" /><div>Se guardaron {okCount} en «{saved}», pero {files.length} no se pudieron subir. Podés reintentarlos.</div></div> : null}
          </form>
        </Modal>
      ) : null}
    </div>
  );
}
