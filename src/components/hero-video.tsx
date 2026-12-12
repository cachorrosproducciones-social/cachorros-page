"use client";

import { useState, useSyncExternalStore } from "react";

const preference = "(prefers-reduced-motion: reduce)";
function subscribe(change: () => void) {
  const media = window.matchMedia(preference);
  media.addEventListener("change", change);
  return () => media.removeEventListener("change", change);
}
const prefersStill = () => window.matchMedia(preference).matches;
const initialStill = () => true;

export function HeroVideo({ src }: { src: string }) {
  const reduced = useSyncExternalStore(subscribe, prefersStill, initialStill);
  const [started, setStarted] = useState(false);
  const [failed, setFailed] = useState(false);

  if (reduced || failed) return null;

  return (
    <video src={src} className="lp-video__media" data-started={started || undefined}
      autoPlay muted playsInline loop disablePictureInPicture aria-hidden="true"
      onPlaying={() => setStarted(true)} onError={() => setFailed(true)} />
  );
}
