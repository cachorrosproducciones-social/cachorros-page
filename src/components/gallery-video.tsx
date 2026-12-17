"use client";

import { useEffect, useRef, useState } from "react";
import { PREVIEW_SECONDS } from "@/lib/gallery-drive-rules";
import { Icon } from "./icons";

/**
 * Video de la galería: sin sonido, y SOLO mientras está en pantalla (ahorra datos y batería; fuera de pantalla se pausa).
 * Muestra únicamente los primeros PREVIEW_SECONDS segundos, en bucle; el video completo se ve en Drive (`fullUrl`).
 * Antes de reproducir se ve el cuadro fijo (`poster`) y el video no se descarga (`preload="none"`).
 * Tiene botón para pausar o reproducir, salvo con `bare` (portada): ahí va solo el video, en bucle, sin nada encima.
 * Con «reducir movimiento» no arranca solo: se reproduce con el botón o, en la portada, queda el cuadro fijo.
 */
export function GalleryVideo({ src, poster, label, fullUrl, bare = false }: { src: string; poster: string | null; label: string; fullUrl?: string; bare?: boolean }) {
  const ref = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);
  const [failed, setFailed] = useState(false);
  // Pausa elegida por la persona: el video no vuelve a arrancar solo al reaparecer.
  const userPaused = useRef(false);

  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) userPaused.current = true;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry) return;
        if (entry.isIntersecting && !userPaused.current) void v.play().catch(() => {});
        else if (!entry.isIntersecting) v.pause();
      },
      { threshold: 0.2 },
    );
    io.observe(v);
    return () => io.disconnect();
  }, []);

  // Vigilante: si el video «debería» estar andando y el tiempo no avanza (carga trabada, buffer vacío), se vuelve al inicio y se reintenta.
  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    let last = -1, still = 0, starve = 0;
    const id = window.setInterval(() => {
      if (v.paused || v.ended) { still = 0; starve = 0; last = v.currentTime; return; }
      // Sin datos suficientes: se espera, pero si pasa mucho tiempo se reabre la carga desde el inicio.
      if (v.readyState < 2) { still = 0; starve += 1; if (starve >= 12) { starve = 0; v.load(); void v.play().catch(() => {}); } return; }
      starve = 0;
      if (v.currentTime === last) still += 1; else still = 0;
      last = v.currentTime;
      if (still >= 3) { still = 0; v.currentTime = 0; void v.play().catch(() => {}); }
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  function toggle() {
    const v = ref.current;
    if (!v) return;
    if (v.paused) { userPaused.current = false; void v.play().catch(() => {}); }
    else { userPaused.current = true; v.pause(); }
  }

  return (
    <>
      <video
        ref={ref}
        className="pin__media"
        src={src}
        poster={poster ?? undefined}
        muted
        onTimeUpdate={(e) => { if (e.currentTarget.currentTime >= PREVIEW_SECONDS) e.currentTarget.currentTime = 0; }}
        onEnded={(e) => { e.currentTarget.currentTime = 0; void e.currentTarget.play().catch(() => {}); }}
        playsInline
        preload="none"
        aria-label={label}
        onError={() => setFailed(true)}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
      />
      {failed || bare ? null : <button type="button" className="pin__play" onClick={toggle} aria-pressed={playing} aria-label={playing ? `Pausar: ${label}` : `Reproducir: ${label}`}>
        <Icon name={playing ? "pause" : "play"} />
      </button>}
      {fullUrl && !bare ? <a className="pin__full" href={fullUrl} target="_blank" rel="noopener noreferrer"><span aria-hidden="true">Ver en Drive</span><span className="sr-only">Ver completo en Drive (se abre en una pestaña nueva)</span></a> : null}
    </>
  );
}
