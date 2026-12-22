"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore, useTransition, type FormEvent } from "react";
import { validateAction, type Outcome, type ScanResponse } from "@/app/(staff)/puerta/actions";
import { Icon, type IconName } from "./icons";

// Estado de red como fuente externa (sin setState en efectos).
const subscribeOnline = (cb: () => void) => { window.addEventListener("online", cb); window.addEventListener("offline", cb); return () => { window.removeEventListener("online", cb); window.removeEventListener("offline", cb); }; };

type Shown = Outcome | "sin_red" | "error";
type Ok = Extract<ScanResponse, { ok: true }>;

/** Verde = puede pasar. Naranja = el QR es de otro evento (no se toca la entrada). Rojo = no puede pasar (por el motivo que sea). Siempre con ícono y palabras: nunca solo color. */
const COPY: Record<Shown, { title: string; detail: string; icon: IconName; tone: "go" | "stop" | "warn" }> = {
  aceptado: { title: "Puede pasar", detail: "", icon: "ok", tone: "go" },
  ya_usado: { title: "Entrada ya usada", detail: "No puede pasar.", icon: "warn", tone: "stop" },
  anulado: { title: "No puede pasar", detail: "Entrada anulada por producción.", icon: "no", tone: "stop" },
  evento_incorrecto: { title: "Otro evento", detail: "Este QR no corresponde a este evento. Es una entrada válida de otro evento: no se registró nada y sigue sirviendo allá.", icon: "warn", tone: "warn" },
  invalido: { title: "No puede pasar", detail: "QR no válido: no reconocemos este código.", icon: "no", tone: "stop" },
  sin_red: { title: "Sin conexión", detail: "No se registró ningún ingreso. Reintentá cuando vuelva la señal: no damos por válida ninguna entrada sin confirmarla.", icon: "off", tone: "stop" },
  error: { title: "No se pudo validar", detail: "", icon: "warn", tone: "stop" },
};

/** El verde se cierra solo para no frenar la fila; cualquier rojo espera a que lo vea quien está en la puerta. */
const GO_AUTO_CLOSE_MS = 1600;

const hora = (iso: string | null) => (iso ? new Intl.DateTimeFormat("es-AR", { timeZone: "America/Argentina/Cordoba", hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false }).format(new Date(iso)) : "");

// BarcodeDetector no está en todos los navegadores (p. ej. Safari en iPhone): ahí se lee con jsQR, que se descarga solo si hace falta.
type Detector = { detect(src: CanvasImageSource): Promise<{ rawValue: string }[]> };
type DetectorCtor = new (opts: { formats: string[] }) => Detector;
type Reader = (video: HTMLVideoElement) => Promise<string | null>;

async function makeReader(): Promise<Reader> {
  const Ctor = (window as unknown as { BarcodeDetector?: DetectorCtor }).BarcodeDetector;
  if (Ctor) {
    const detector = new Ctor({ formats: ["qr_code"] });
    return async (video) => (await detector.detect(video))[0]?.rawValue ?? null;
  }
  const { default: jsQR } = await import("jsqr");
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  return async (video) => {
    const scale = Math.min(1, 640 / (video.videoWidth || 640));
    canvas.width = Math.max(1, Math.round(video.videoWidth * scale));
    canvas.height = Math.max(1, Math.round(video.videoHeight * scale));
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
    return jsQR(img.data, img.width, img.height, { inversionAttempts: "dontInvert" })?.data ?? null;
  };
}

/**
 * Escáner de la puerta (REQ-07) a PANTALLA COMPLETA: la cámara ocupa todo y el resultado tapa toda la pantalla, verde si puede
 * pasar y rojo si no (ya usada, anulada, de otra fecha o inválida). La decisión y el registro del ingreso los hace SIEMPRE el
 * servidor (una operación atómica en Postgres: el índice único impide un segundo ingreso aunque dos celulares lean a la vez).
 * Con la red caída se informa «Sin conexión» y nunca se simula una admisión.
 */
export function DoorScanner({ eventId, eventTitle, initialEntered, initialActive, backHref }: { eventId: string; eventTitle: string; initialEntered: number; initialActive: number; backHref: string }) {
  const [shown, setShown] = useState<Shown | null>(null);
  const [data, setData] = useState<Ok | null>(null);
  const [message, setMessage] = useState("");
  const [stats, setStats] = useState({ entered: initialEntered, active: initialActive });
  const [camera, setCamera] = useState<"off" | "starting" | "on" | "denied" | "unsupported">("off");
  const [manual, setManual] = useState(false);
  const [error, setError] = useState<string | undefined>();
  const [pending, start] = useTransition();
  const online = useSyncExternalStore(subscribeOnline, () => navigator.onLine, () => true);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const lastRef = useRef<{ code: string; at: number }>({ code: "", at: 0 });
  const busyRef = useRef(false); // mientras hay un resultado en pantalla o una consulta en curso no se lee otro código
  const titleRef = useRef<HTMLHeadingElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);

  // El teclado del celular no achica la pantalla del escáner (solo la «ventana visible»): se ajusta el alto a lo que queda arriba
  // del teclado para que el campo del código y el botón «Validar» nunca queden tapados.
  useEffect(() => {
    const vv = window.visualViewport;
    const root = rootRef.current;
    if (!vv || !root) return;
    const fit = () => { root.style.setProperty("--vvh", `${vv.height}px`); root.style.setProperty("--vvt", `${vv.offsetTop}px`); };
    fit();
    vv.addEventListener("resize", fit);
    vv.addEventListener("scroll", fit);
    return () => { vv.removeEventListener("resize", fit); vv.removeEventListener("scroll", fit); };
  }, []);

  useEffect(() => { busyRef.current = pending || shown !== null; }, [pending, shown]);
  useEffect(() => { if (shown) titleRef.current?.focus(); }, [shown]);

  const dismiss = useCallback(() => { setShown(null); lastRef.current = { code: lastRef.current.code, at: Date.now() }; }, []);
  useEffect(() => {
    if (shown !== "aceptado") return;
    const id = setTimeout(dismiss, GO_AUTO_CLOSE_MS);
    return () => clearTimeout(id);
  }, [shown, dismiss]);

  const validate = useCallback((code: string) => {
    busyRef.current = true;
    start(async () => {
      let outcome: Shown = "error";
      if (!navigator.onLine) { outcome = "sin_red"; setShown(outcome); navigator.vibrate?.([200, 80, 200]); return; }
      try {
        const res = await validateAction({ eventId, code });
        if (!res.ok) { setMessage(res.error); outcome = "error"; }
        else { setData(res); setStats({ entered: res.entered, active: res.active }); outcome = res.outcome; }
      } catch {
        outcome = "sin_red"; // la solicitud no llegó: no se registró nada
      }
      setShown(outcome);
      navigator.vibrate?.(outcome === "aceptado" ? 120 : [250, 100, 250]);
    });
  }, [eventId]);

  const stopCamera = useCallback(() => { streamRef.current?.getTracks().forEach((t) => t.stop()); streamRef.current = null; setCamera("off"); }, []);
  useEffect(() => stopCamera, [stopCamera]);

  const startCamera = useCallback(async () => {
    if (!navigator.mediaDevices?.getUserMedia) { setCamera("unsupported"); return; }
    setCamera("starting");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 } }, audio: false });
      streamRef.current = stream;
      setCamera("on");
      // Mejor esfuerzo: pantalla completa del navegador (en iPhone no existe y no pasa nada).
      document.documentElement.requestFullscreen?.().catch(() => {});
    } catch { setCamera("denied"); }
  }, []);

  // El <video> vive siempre en pantalla: se le conecta la cámara cuando está lista y se lee un cuadro cada ~200 ms.
  useEffect(() => {
    if (camera !== "on") return;
    const video = videoRef.current, stream = streamRef.current;
    if (!video || !stream) return;
    video.srcObject = stream;
    void video.play().catch(() => {});
    let alive = true, timer: ReturnType<typeof setTimeout>;
    void makeReader().then((read) => {
      const tick = async () => {
        if (!alive) return;
        if (!busyRef.current && video.readyState >= 2) {
          try {
            const raw = await read(video);
            const now = Date.now();
            if (raw && (raw !== lastRef.current.code || now - lastRef.current.at > 2500)) { lastRef.current = { code: raw, at: now }; validate(raw); }
          } catch { /* un cuadro sin código */ }
        }
        timer = setTimeout(tick, 200);
      };
      void tick();
    });
    return () => { alive = false; clearTimeout(timer); };
  }, [camera, validate]);

  // Si el permiso ya estaba dado, la cámara arranca sola; si no, el botón grande la activa (el navegador pide permiso con un toque).
  useEffect(() => {
    let alive = true;
    void navigator.permissions?.query({ name: "camera" as PermissionName }).then((p) => { if (alive && p.state === "granted") void startCamera(); }).catch(() => {});
    return () => { alive = false; };
  }, [startCamera]);

  // Que el celular no se apague en medio de la fila.
  useEffect(() => {
    let lock: WakeLockSentinel | null = null;
    const take = () => { void navigator.wakeLock?.request("screen").then((l) => { lock = l; }).catch(() => {}); };
    take();
    const onVisible = () => { if (document.visibilityState === "visible") take(); };
    document.addEventListener("visibilitychange", onVisible);
    return () => { document.removeEventListener("visibilitychange", onVisible); void lock?.release(); if (document.fullscreenElement) void document.exitFullscreen().catch(() => {}); };
  }, []);

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const code = String(new FormData(e.currentTarget).get("code") ?? "").trim();
    if (code.length < 2) { setError("Escribí el código de la entrada."); return; }
    setError(undefined);
    validate(code);
    e.currentTarget.reset();
    setManual(false);
  }

  const c = shown ? COPY[shown] : null;
  return (
    <div ref={rootRef} className={manual ? "scanfs scanfs--manual" : "scanfs"} role="region" aria-label="Escáner de entradas">
      <video ref={videoRef} muted playsInline aria-hidden="true" className={camera === "on" ? "scanfs__video" : "scanfs__video scanfs__video--off"} />

      <header className="scanfs__bar">
        <Link prefetch={false} className="scanfs__back" href={backHref}><Icon name="back" width={22} height={22} />Salir</Link>
        <div className="scanfs__title"><b>{eventTitle}</b><span className="num" role="status" aria-label={`Ingresaron ${stats.entered} de ${stats.active}`}>{stats.entered} / {stats.active}</span></div>
        {online ? null : <span className="scanfs__offline"><Icon name="off" width={18} height={18} />Sin conexión</span>}
      </header>

      <div className="scanfs__center">
        {camera === "on" ? (
          <div className="scanfs__frame" aria-hidden="true"><span /></div>
        ) : (
          <div className="scanfs__gate">
            {camera === "denied" ? <p role="alert"><Icon name="warn" width={28} height={28} /> No pudimos usar la cámara (permiso denegado o sin HTTPS). Habilitala en el navegador o escribí el código a mano.</p> : null}
            {camera === "unsupported" ? <p role="status"><Icon name="warn" width={28} height={28} /> Este navegador no puede usar la cámara. Escribí el código a mano o probá con Chrome.</p> : null}
            <button type="button" className="scanfs__start" onClick={startCamera} disabled={camera === "starting"}>
              <Icon name="cam" width={34} height={34} />{camera === "starting" ? "Abriendo cámara…" : "Activar cámara y escanear"}
            </button>
          </div>
        )}
      </div>

      <footer className="scanfs__foot">
        {camera === "on" ? <p className="scanfs__hint">Apuntá al QR de la entrada</p> : null}
        {manual ? (
          <form className="scanfs__manual" onSubmit={onSubmit} noValidate>
            <label htmlFor="scan-code">Código de la entrada</label>
            <div>
              <input id="scan-code" name="code" enterKeyHint="go" autoComplete="off" autoCapitalize="none" spellCheck={false} autoFocus aria-invalid={error ? true : undefined} aria-describedby={error ? "scan-code-err" : undefined} />
              <button type="submit" disabled={pending}>{pending ? "Validando…" : "Validar"}</button>
            </div>
            {error ? <p id="scan-code-err" role="alert">{error}</p> : null}
          </form>
        ) : null}
        <div className="scanfs__tools">
          <button type="button" onClick={() => { setManual((v) => !v); setError(undefined); }} aria-expanded={manual}>{manual ? "Cerrar" : "Escribir código a mano"}</button>
          {camera === "on" ? <button type="button" onClick={stopCamera}>Apagar cámara</button> : null}
        </div>
      </footer>

      {c && shown ? (
        <div className={`scanfs__verdict scanfs__verdict--${c.tone}`} onClick={dismiss} role={shown === "aceptado" ? "status" : "alert"}>
          <Icon name={c.icon} className="scanfs__icon" />
          <h1 ref={titleRef} tabIndex={-1}>{c.title}</h1>
          <p className="scanfs__event">Escaneando en: {eventTitle}</p>
          {shown === "aceptado" && data ? <p className="scanfs__detail">{data.typeName} · Entrada {data.seq} de {data.total} del pedido</p> : null}
          {shown === "ya_usado" && data ? <p className="scanfs__detail">Ya ingresó a las <span className="num">{hora(data.firstScannedAt)}</span>. No puede pasar.</p> : null}
          {shown !== "aceptado" && shown !== "ya_usado" ? <p className="scanfs__detail">{shown === "error" ? message : c.detail}</p> : null}
          <button type="button" className="scanfs__next" onClick={(e) => { e.stopPropagation(); dismiss(); }}>{shown === "sin_red" || shown === "error" ? "Reintentar" : "Siguiente"}</button>
          <span className="scanfs__tap" aria-hidden="true">Tocá la pantalla para seguir</span>
        </div>
      ) : null}
    </div>
  );
}
