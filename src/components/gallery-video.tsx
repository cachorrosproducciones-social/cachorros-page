"use client";

import { useEffect, useRef, useState } from "react";
import { Icon } from "./icons";

/**
 * Video de la galería: sin sonido, en loop, y SOLO mientras está en pantalla (ahorra datos y batería; fuera de pantalla se pausa).
 * Antes de reproducir se ve el cuadro fijo (`poster`) y el video no se descarga (`preload="none"`).
 * Siempre hay un botón visible para pausar o reproducir. Con «reducir movimiento» no arranca solo: se reproduce con el botón.
 */
export function GalleryVideo({ src, poster, label }: { src: string; poster: string | null; label: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);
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
      { threshold: 0.5 },
    );
    io.observe(v);
    return () => io.disconnect();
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
        loop
        playsInline
        preload="none"
        aria-label={label}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
      />
      <button type="button" className="pin__play" onClick={toggle} aria-pressed={playing} aria-label={playing ? `Pausar: ${label}` : `Reproducir: ${label}`}>
        <Icon name={playing ? "pause" : "play"} />
      </button>
    </>
  );
}
