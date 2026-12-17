"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Icon, type IconName } from "./icons";

/**
 * Avisos del panel (abajo a la izquierda). Cada acción del personal responde con uno, y el tipo se reconoce de un vistazo
 * por color + ícono + título (nunca solo por color):
 *  - success (verde, ✓): se guardó o se hizo.
 *  - error (rojo, ✕): no se pudo; se queda más tiempo y se lee en voz alta de inmediato.
 *  - warning (ámbar, ⚠): se hizo a medias o hay algo que revisar.
 *  - info (azul, i): aviso neutro (en curso, sin cambios).
 * Pausa al pasar el puntero o enfocar, se cierra con la X o con Esc, y respeta «reducir movimiento».
 */
export type ToastKind = "success" | "error" | "warning" | "info";
type Opts = { title?: string; duration?: number };
type Item = { id: number; kind: ToastKind; title: string; text: string; duration: number };

const META: Record<ToastKind, { icon: IconName; title: string; ms: number }> = {
  success: { icon: "ok", title: "Listo", ms: 5000 },
  error: { icon: "no", title: "No se pudo completar", ms: 9000 },
  warning: { icon: "warn", title: "Atención", ms: 8000 },
  info: { icon: "info", title: "Aviso", ms: 5000 },
};
const MAX = 4;

type Api = { success: (t: string, o?: Opts) => void; error: (t: string, o?: Opts) => void; warning: (t: string, o?: Opts) => void; info: (t: string, o?: Opts) => void; dismiss: (id: number) => void };
const Ctx = createContext<Api | null>(null);

/** Sin proveedor (p. ej. una prueba aislada) no rompe: los avisos simplemente no se muestran. */
const NOOP: Api = { success() {}, error() {}, warning() {}, info() {}, dismiss() {} };
export function useToast(): Api { return useContext(Ctx) ?? NOOP; }

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<Item[]>([]);
  const seq = useRef(0);
  const dismiss = useCallback((id: number) => setItems((l) => l.filter((t) => t.id !== id)), []);
  const push = useCallback((kind: ToastKind, text: string, o?: Opts) => {
    if (!text) return;
    setItems((l) => {
      const rest = l.filter((t) => !(t.kind === kind && t.text === text)); // el mismo aviso no se apila: se renueva
      return [...rest, { id: ++seq.current, kind, text, title: o?.title ?? META[kind].title, duration: o?.duration ?? META[kind].ms }].slice(-MAX);
    });
  }, []);
  const api = useMemo<Api>(() => ({
    success: (t, o) => push("success", t, o), error: (t, o) => push("error", t, o),
    warning: (t, o) => push("warning", t, o), info: (t, o) => push("info", t, o), dismiss,
  }), [push, dismiss]);

  // Capa superior (popover): queda por encima de las ventanas emergentes (<dialog>) que estén abiertas.
  const region = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = region.current;
    if (!el || typeof el.showPopover !== "function") return;
    try { if (el.matches(":popover-open")) el.hidePopover(); if (items.length) el.showPopover(); } catch { /* sin soporte: queda en el flujo normal */ }
  }, [items]);

  useEffect(() => {
    if (!items.length) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setItems((l) => l.slice(0, -1)); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [items.length]);

  return (
    <Ctx.Provider value={api}>
      {children}
      <div ref={region} popover="manual" className="toasts" role="region" aria-label="Avisos">
        {items.map((t) => <ToastCard key={t.id} item={t} onClose={dismiss} />)}
      </div>
    </Ctx.Provider>
  );
}

function ToastCard({ item, onClose }: { item: Item; onClose: (id: number) => void }) {
  const [paused, setPaused] = useState(false);
  const left = useRef(item.duration);
  const startedAt = useRef(0);
  useEffect(() => {
    if (paused) return;
    startedAt.current = Date.now();
    const timer = setTimeout(() => onClose(item.id), left.current);
    return () => { clearTimeout(timer); left.current = Math.max(800, left.current - (Date.now() - startedAt.current)); };
  }, [paused, item.id, onClose]);
  const m = META[item.kind];
  return (
    <div
      className={`toast toast--${item.kind}`}
      role={item.kind === "error" ? "alert" : "status"}
      aria-live={item.kind === "error" ? "assertive" : "polite"}
      onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)} onBlur={() => setPaused(false)}
    >
      <span className="toast__icon"><Icon name={m.icon} /></span>
      <div className="toast__body"><b className="toast__title">{item.title}</b><p className="toast__text">{item.text}</p></div>
      <button type="button" className="toast__x" aria-label="Cerrar aviso" onClick={() => onClose(item.id)}><Icon name="close" /></button>
      <span className="toast__bar" style={{ animationDuration: `${item.duration}ms`, animationPlayState: paused ? "paused" : "running" }} aria-hidden="true" />
    </div>
  );
}

/**
 * Para pantallas que ya guardan el resultado en un estado `{ ok, text }`: cada objeto nuevo dispara un aviso (verde si ok, rojo si no).
 * No dibuja nada en el lugar donde se usa.
 */
export type Outcome = { ok: boolean; text: string; title?: string; kind?: ToastKind } | null;
export function Announce({ msg }: { msg: Outcome }) {
  const toast = useToast();
  useEffect(() => {
    if (!msg) return;
    const kind = msg.kind ?? (msg.ok ? "success" : "error");
    toast[kind](msg.text, msg.title ? { title: msg.title } : undefined);
  }, [msg, toast]);
  return null;
}

/**
 * Resultado que llega en la dirección (p. ej. `?ok=conectado` tras volver de Google): se muestra una vez como aviso y se
 * quita de la barra de direcciones para que recargar no lo repita.
 */
export function FlashToast({ kind, title, text, params = ["ok", "error"] }: { kind: ToastKind; title: string; text: string; params?: string[] }) {
  const toast = useToast();
  useEffect(() => {
    toast[kind](text, { title });
    const url = new URL(window.location.href);
    let changed = false;
    for (const p of params) if (url.searchParams.has(p)) { url.searchParams.delete(p); changed = true; }
    if (changed) window.history.replaceState(window.history.state, "", url);
  // Solo al montar: el aviso corresponde a esta carga de la página.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return null;
}
