"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { checkUpload, UPLOAD_MIME } from "@/lib/drive/rules";
import { uploadResumable } from "@/lib/drive/upload-client";
import { Icon } from "./icons";
import { Button } from "./ui";

interface Progress { name: string; pct: number; state: "pendiente" | "subiendo" | "listo" | "error"; error?: string }

async function post(url: string, body: unknown) {
  const r = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const data = (await r.json().catch(() => ({}))) as { error?: string; uploadUrl?: string };
  if (!r.ok) throw new Error(data.error ?? "No se pudo completar.");
  return data;
}

export function DriveManager({ folderId }: { folderId: string }) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [creating, setCreating] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [items, setItems] = useState<Progress[]>([]);

  async function createFolder(e: FormEvent) {
    e.preventDefault();
    setCreating(true);
    setMsg(null);
    try {
      await post("/api/admin/drive/folders", { name, parentId: folderId });
      setName("");
      setMsg({ ok: true, text: "Carpeta creada." });
      router.refresh();
    } catch (err) {
      setMsg({ ok: false, text: (err as Error).message });
    } finally {
      setCreating(false);
    }
  }

  async function onFiles(input: HTMLInputElement) {
    const files = Array.from(input.files ?? []);
    input.value = "";
    if (!files.length) return;
    setUploading(true);
    setMsg(null);
    setItems(files.map((f) => ({ name: f.name, pct: 0, state: "pendiente" })));
    const patch = (i: number, p: Partial<Progress>) => setItems((all) => all.map((it, k) => (k === i ? { ...it, ...p } : it)));
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    for (const [i, file] of files.entries()) {
      try {
        const check = checkUpload({ name: file.name, mimeType: file.type, size: file.size });
        if (!check.ok) throw new Error(check.error);
        patch(i, { state: "subiendo" });
        const { uploadUrl } = await post("/api/admin/drive/upload", { name: file.name, mimeType: file.type, size: file.size, parentId: folderId });
        await uploadResumable(uploadUrl!, file, (n) => patch(i, { pct: Math.floor((n / file.size) * 100) }));
        patch(i, { pct: 100, state: "listo" });
      } catch (err) {
        patch(i, { state: "error", error: (err as Error).message });
      }
    }
    window.removeEventListener("beforeunload", warn);
    setUploading(false);
    router.refresh();
  }

  return (
    <div className="stack">
      {msg ? <div className="alert alert--soft" role={msg.ok ? "status" : "alert"}><Icon name={msg.ok ? "ok" : "warn"} /><div>{msg.text}</div></div> : null}
      <form onSubmit={createFolder} className="card stack" noValidate aria-label="Nueva carpeta">
        <h2 className="h-ui">Nueva carpeta</h2>
        <div className="field">
          <label htmlFor="drv-folder">Nombre de la carpeta</label>
          <input id="drv-folder" className="input" value={name} maxLength={120} onChange={(e) => setName(e.target.value)} autoComplete="off" />
        </div>
        <div className="tools"><Button type="submit" disabled={creating || !name.trim()}>Crear carpeta</Button></div>
      </form>
      <div className="card stack">
        <h2 className="h-ui">Subir fotos y videos</h2>
        <div className="field">
          <label htmlFor="drv-files">Archivos para esta carpeta</label>
          <input id="drv-files" className="input" type="file" multiple accept={UPLOAD_MIME.join(",")} disabled={uploading} onChange={(e) => void onFiles(e.currentTarget)} />
          <p className="hint">JPG, PNG, WebP, HEIC, MP4, MOV o WebM, hasta 5 GB cada uno. No cierres esta pestaña mientras suben.</p>
        </div>
        {items.length ? (
          <ul className="drv-up" aria-live="polite">
            {items.map((it, i) => (
              <li key={`${it.name}-${i}`}>
                <span>{it.name}</span>
                <progress max={100} value={it.pct} aria-label={`Avance de ${it.name}`} />
                <span className="small mute">{it.state === "listo" ? "Subido" : it.state === "error" ? it.error : it.state === "pendiente" ? "En espera" : `${it.pct} %`}</span>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    </div>
  );
}
