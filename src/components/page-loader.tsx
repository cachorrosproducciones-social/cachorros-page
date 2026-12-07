"use client";

import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";

/**
 * Loader de marca: fondo negro total, la huella gira como una moneda y, cuando la página está lista, se agranda
 * haciéndose transparente por dentro (la página se ve a través de la huella) hasta desaparecer.
 * Se muestra al cargar el sitio y al pasar de una sección a otra. El HTML del servidor ya lo trae visible, así que el
 * contenido nunca parpadea antes de cubrirse. Sin JavaScript se oculta (ver <noscript>); con «reducir movimiento»
 * no gira ni se agranda: solo se desvanece. Las rutas internas de personal, la API y las descargas no lo activan.
 */
type Phase = "cover" | "opening" | "gone";

const MAX_WAIT_MS = 6000;
const reduced = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
// Los navegadores automatizados (pruebas) no lo ven salvo que se pida: así las pruebas no esperan la animación.
const disabledByAutomation = () => {
  try { return navigator.webdriver && localStorage.getItem("cachorros-loader") !== "on"; } catch { return navigator.webdriver; }
};

export function PageLoader() {
  const path = usePathname();
  const [phase, setPhase] = useState<Phase>("cover");
  const [entering, setEntering] = useState(false);
  const logo = useRef<HTMLImageElement>(null);
  const pending = useRef(false);
  const pathRef = useRef(path);
  const safety = useRef<number | undefined>(undefined);

  const clearSafety = () => { if (safety.current) window.clearTimeout(safety.current); safety.current = undefined; };

  /** Espera a que la moneda termine una vuelta (queda de frente) y abre la huella. */
  const open = useCallback(() => {
    clearSafety();
    const el = logo.current;
    let done = false;
    const go = () => { if (done) return; done = true; el?.removeEventListener("animationiteration", go); setPhase("opening"); };
    if (!el || reduced()) { go(); return; }
    el.addEventListener("animationiteration", go);
    window.setTimeout(go, 1600);
  }, []);

  // Carga inicial: cuando termina de cargar la página (y la silueta está lista), abre.
  useEffect(() => {
    let cancelled = false;
    if (disabledByAutomation()) { void Promise.resolve().then(() => { if (!cancelled) setPhase("gone"); }); return () => { cancelled = true; }; }
    const sil = new window.Image();
    sil.src = "/brand/huella-silueta.png";
    const silhouette = sil.decode().catch(() => undefined);
    const loaded = document.readyState === "complete" ? Promise.resolve() : new Promise<void>((r) => window.addEventListener("load", () => r(), { once: true }));
    const cap = new Promise<void>((r) => window.setTimeout(r, MAX_WAIT_MS));
    void Promise.race([Promise.all([loaded, silhouette]), cap]).then(() => { if (!cancelled) open(); });
    return () => { cancelled = true; };
  }, [open]);

  // Cambio de sección: al llegar la nueva ruta (y pintarse), abre.
  useEffect(() => {
    pathRef.current = path;
    if (!pending.current) return;
    pending.current = false;
    const id = window.requestAnimationFrame(() => window.requestAnimationFrame(open));
    return () => window.cancelAnimationFrame(id);
  }, [path, open]);

  // Cubre al empezar a navegar (clic en un enlace interno o botón atrás/adelante).
  useEffect(() => {
    if (disabledByAutomation()) return;
    const cover = () => {
      if (reduced()) return;
      pending.current = true;
      // Se pinta YA, antes de que la navegación cambie el contenido: primero el loader, después la página.
      flushSync(() => { setEntering(true); setPhase("cover"); });
      clearSafety();
      safety.current = window.setTimeout(() => { pending.current = false; open(); }, MAX_WAIT_MS);
    };
    const onClick = (e: MouseEvent) => {
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!a || (a.target && a.target !== "_self") || a.hasAttribute("download")) return;
      let url: URL;
      try { url = new URL(a.href, location.href); } catch { return; }
      if (url.origin !== location.origin || url.pathname === location.pathname) return;
      if (/^\/(api|auth|admin)(\/|$)/.test(url.pathname)) return;
      cover();
    };
    const onPop = () => { if (location.pathname !== pathRef.current && !/^\/(api|auth|admin)(\/|$)/.test(location.pathname)) cover(); };
    document.addEventListener("click", onClick, true);
    window.addEventListener("popstate", onPop);
    return () => { document.removeEventListener("click", onClick, true); window.removeEventListener("popstate", onPop); clearSafety(); };
  }, [open]);

  // Respaldo: si el navegador no emite el fin de la animación (p. ej. «reducir movimiento» la anula), igual se retira.
  useEffect(() => {
    if (phase !== "opening") return;
    const id = window.setTimeout(() => { setPhase("gone"); setEntering(false); }, reduced() ? 60 : 1600);
    return () => window.clearTimeout(id);
  }, [phase]);

  if (phase === "gone") return null;
  return (
    <>
      <noscript><style>{".loader{display:none!important}"}</style></noscript>
      <div
        className={`loader loader--${phase}${entering ? " is-entering" : ""}`}
        role="status"
        aria-label="Cargando"
        onAnimationEnd={(e) => { if (e.animationName === "loader-open" || e.animationName === "loader-fade") { setPhase("gone"); setEntering(false); } }}
      >
        <div className="loader__veil" />
        {/* eslint-disable-next-line @next/next/no-img-element -- imagen de marca fija, ya en caché; sin optimizador */}
        <img ref={logo} className="loader__logo" src="/brand/huella.png" alt="" width={600} height={540} />
        {/* El nombre no gira con la huella: sube y se mantiene quieto (respira apenas) para leerse con comodidad. */}
        {/* eslint-disable-next-line @next/next/no-img-element -- imagen de marca fija */}
        <img className="loader__word" src="/brand/lettering.png" alt="" width={420} height={58} />
      </div>
    </>
  );
}
