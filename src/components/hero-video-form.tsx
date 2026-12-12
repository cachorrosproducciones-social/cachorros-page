"use client";

import { useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { prepareMedia } from "@/lib/gallery-client";
import { HERO_UPLOAD_LIMITS } from "@/lib/hero-media";
import { Icon } from "./icons";

export function HeroVideoForm({ media }: { media: { video: string; poster: string } | null }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [chosen, setChosen] = useState("");
  const [feedback, setFeedback] = useState<{ error: boolean; text: string } | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const file = input.current?.files?.[0];
    if (!file || busy) return;
    setFeedback(null);
    if (!file.size || file.size > HERO_UPLOAD_LIMITS.video) {
      setFeedback({ error: true, text: "Elegí un MP4 de hasta 4 MB. Para la portada, usá un fragmento corto y sin audio." });
      return;
    }

    setBusy(true);
    try {
      const prepared = await prepareMedia(file);
      if (prepared.mime !== "video/mp4" || !prepared.poster) throw new Error("Elegí un MP4 que este navegador pueda reproducir.");
      const data = new FormData();
      data.set("video", prepared.file, "portada.mp4");
      data.set("poster", prepared.poster, "fotograma.jpg");
      const response = await fetch("/api/admin/portada/video", { method: "POST", body: data });
      const result = await response.json().catch(() => ({})) as { error?: string };
      if (!response.ok) throw new Error(result.error ?? "No pudimos cambiar el video. Probá de nuevo.");
      if (input.current) input.current.value = "";
      setChosen("");
      setFeedback({ error: false, text: "Video de portada publicado." });
      router.refresh();
    } catch (error) {
      setFeedback({ error: true, text: error instanceof Error ? error.message : "No pudimos cambiar el video. Probá de nuevo." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="card stack hv" onSubmit={submit}>
      <h2 className="h-ui">Video de portada</h2>
      <div className="hv__body">
      {media ? <video className="hero-video-preview" src={media.video} poster={media.poster}
        preload="none" controls muted playsInline aria-label="Video de portada actual" /> : null}
      <div className="stack">
      <p className="mute" id="portada-video-ayuda">MP4 de hasta 4 MB. Usá un fragmento corto sin audio. El sitio muestra un fotograma mientras arranca el video.</p>
      <div className="pick">
        <input id="portada-video" className="sr-only" ref={input} type="file" accept=".mp4,video/mp4" aria-describedby="portada-video-ayuda" disabled={busy}
          onChange={(e) => { setChosen(e.target.files?.[0]?.name ?? ""); setFeedback(null); }} />
        <label className="filedrop" htmlFor="portada-video">
          <Icon name="up" width={24} height={24} />
          <b>{media ? "Elegí el video nuevo" : "Elegí el video de portada"}</b>
          <small>{chosen || "Ningún archivo elegido"}</small>
        </label>
      </div>
      {feedback ? <p className="alert" role={feedback.error ? "alert" : "status"}>{feedback.text}</p> : null}
      <div>
        <button className="btn" type="submit" disabled={busy || !chosen}>
          {busy ? "Guardando…" : media ? "Reemplazar video" : "Publicar video"}
        </button>
      </div>
      </div>
      </div>
    </form>
  );
}
