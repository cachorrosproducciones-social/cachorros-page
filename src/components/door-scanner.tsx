"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore, useTransition, type FormEvent } from "react";
import { validateAction, type Outcome, type ScanResponse } from "@/app/(staff)/puerta/actions";
import { Field } from "./field";
import { Icon, type IconName } from "./icons";
import { Button, Status } from "./ui";

// Estado de red como fuente externa (sin setState en efectos).
const subscribeOnline = (cb: () => void) => { window.addEventListener("online", cb); window.addEventListener("offline", cb); return () => { window.removeEventListener("online", cb); window.removeEventListener("offline", cb); }; };

type Shown = Outcome | "sin_red" | "error";
type Ok = Extract<ScanResponse, { ok: true }>;

const COPY: Record<Shown, { title: string; detail: string; icon: IconName; tone: "ok" | "used" | "bad" }> = {
  aceptado: { title: "Entrada válida", detail: "Puede ingresar.", icon: "ok", tone: "ok" },
  ya_usado: { title: "QR ya usado", detail: "Esta entrada ya ingresó.", icon: "warn", tone: "used" },
  anulado: { title: "Entrada anulada", detail: "Fue anulada por producción. No ingresa.", icon: "no", tone: "bad" },
  evento_incorrecto: { title: "Es de otra fecha", detail: "Esta entrada corresponde a otro evento.", icon: "no", tone: "bad" },
  invalido: { title: "QR no válido", detail: "No reconocemos este código.", icon: "no", tone: "bad" },
  sin_red: { title: "Sin conexión", detail: "No se registró ningún ingreso. Reintentá cuando vuelva la señal: no damos por válida ninguna entrada sin confirmarla.", icon: "off", tone: "bad" },
  error: { title: "No se pudo validar", detail: "", icon: "warn", tone: "bad" },
};

const hora = (iso: string | null) => (iso ? new Intl.DateTimeFormat("es-AR", { timeZone: "America/Argentina/Cordoba", hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false }).format(new Date(iso)) : "");

// BarcodeDetector no está en todos los navegadores (p. ej. Safari): ahí queda la entrada manual.
type Detector = { detect(src: CanvasImageSource): Promise<{ rawValue: string }[]> };
type DetectorCtor = new (opts: { formats: string[] }) => Detector;

/**
 * Puerta (REQ-07). Un solo foco, resultado en pantalla completa con ícono + frase + datos mínimos (sin nombres ni correos).
 * Con red caída se informa «Sin conexión» y NUNCA se simula una admisión: la decisión siempre la toma el servidor.
 */
/** `embedded`: dentro del panel de administración (que ya tiene su título de página), los títulos bajan un nivel. */
export function DoorScanner({ eventId, eventTitle, initialEntered, initialActive, embedded = false }: { eventId: string; eventTitle: string; initialEntered: number; initialActive: number; embedded?: boolean }) {
  const H = embedded ? "h2" : "h1";
  const [shown, setShown] = useState<Shown | null>(null);
  const [data, setData] = useState<Ok | null>(null);
  const [message, setMessage] = useState("");
  const [stats, setStats] = useState({ entered: initialEntered, active: initialActive });
  const [error, setError] = useState<string | undefined>();
  const [camera, setCamera] = useState<"off" | "on" | "denied" | "unsupported">("off");
  const [pending, start] = useTransition();
  const online = useSyncExternalStore(subscribeOnline, () => navigator.onLine, () => true);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const lastRef = useRef<{ code: string; at: number }>({ code: "", at: 0 });

  useEffect(() => { if (shown) titleRef.current?.focus(); }, [shown]);

  const validate = useCallback((code: string) => {
    start(async () => {
      if (!navigator.onLine) { setShown("sin_red"); return; }
      try {
        const res = await validateAction({ eventId, code });
        if (!res.ok) { setMessage(res.error); setShown("error"); return; }
        setData(res); setStats({ entered: res.entered, active: res.active }); setShown(res.outcome);
      } catch {
        setShown("sin_red"); // la solicitud no llegó: no se registró nada
      }
    });
  }, [eventId]);

  const stopCamera = useCallback(() => { streamRef.current?.getTracks().forEach((t) => t.stop()); streamRef.current = null; setCamera("off"); }, []);
  useEffect(() => stopCamera, [stopCamera]);

  async function startCamera() {
    const Ctor = (window as unknown as { BarcodeDetector?: DetectorCtor }).BarcodeDetector;
    if (!Ctor || !navigator.mediaDevices?.getUserMedia) { setCamera("unsupported"); return; }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" }, audio: false });
      streamRef.current = stream;
      setCamera("on");
      const detector = new Ctor({ formats: ["qr_code"] });
      const tick = async () => {
        const v = videoRef.current;
        if (!streamRef.current) return;
        if (v && v.readyState >= 2) {
          try {
            const codes = await detector.detect(v);
            const raw = codes[0]?.rawValue;
            const now = Date.now();
            if (raw && (raw !== lastRef.current.code || now - lastRef.current.at > 2500)) { lastRef.current = { code: raw, at: now }; validate(raw); }
          } catch { /* un cuadro sin código */ }
        }
        setTimeout(tick, 250);
      };
      requestAnimationFrame(() => { if (videoRef.current) { videoRef.current.srcObject = stream; void videoRef.current.play(); } void tick(); });
    } catch { setCamera("denied"); }
  }

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const code = String(new FormData(e.currentTarget).get("code") ?? "").trim();
    if (code.length < 2) { setError("Escribí el código de la entrada."); return; }
    setError(undefined);
    validate(code);
    e.currentTarget.reset();
  }

  if (shown) {
    const c = COPY[shown];
    return (
      <div className="verdict-wrap">
        <div className={`verdict verdict--${c.tone}`} role={shown === "aceptado" ? "status" : "alert"}>
          <Icon name={c.icon} className="big" />
          <H ref={titleRef} tabIndex={-1} className="display">{c.title}</H>
          <p style={{ fontWeight: 700, fontSize: "1.15rem", maxWidth: "36ch" }}>{shown === "error" ? message : c.detail}</p>
          {data && shown === "aceptado" ? <dl><dt>Tipo</dt><dd>{data.typeName}</dd><dt>Entrada</dt><dd>{data.seq} de {data.total} del pedido</dd></dl> : null}
          {data && shown === "ya_usado" ? <dl><dt>Ingresó</dt><dd className="num">{hora(data.firstScannedAt)}</dd><dt>Entrada</dt><dd>{data.seq} de {data.total} del pedido</dd></dl> : null}
          <Button block onClick={() => setShown(null)}>{shown === "sin_red" || shown === "error" ? "Reintentar" : shown === "aceptado" ? "Siguiente" : "Entendido"}</Button>
        </div>
      </div>
    );
  }

  return (
    <div className="door">
      <div className="tier">
        <H className="h-ui">Puerta · {eventTitle}</H>
        {online ? <Status kind="ok">En línea</Status> : <Status kind="no">Sin conexión</Status>}
      </div>
      <div className="scan" aria-label="Visor de la cámara" role="group">
        {camera === "on" ? <video ref={videoRef} muted playsInline style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" }} /> : <p>Apuntá al QR de la entrada</p>}
      </div>
      {camera === "denied" ? <div role="alert" className="alert"><Icon name="warn" width={26} height={26} /><div>No pudimos usar la cámara (permiso denegado o sin HTTPS). Ingresá el código a mano.</div></div> : null}
      {camera === "unsupported" ? <div role="status" className="alert"><Icon name="warn" width={26} height={26} /><div>Este navegador no lee QR con la cámara. Ingresá el código a mano o probá con Chrome.</div></div> : null}
      {camera === "on" ? <Button block variant="ghost" onClick={stopCamera}>Apagar la cámara</Button> : <Button block icon="cam" onClick={startCamera} disabled={pending}>Activar cámara y escanear</Button>}
      <form className="stack" onSubmit={onSubmit} noValidate>
        <Field label="O ingresá el código a mano" name="code" autoComplete="off" autoCapitalize="none" spellCheck={false} error={error} />
        <Button type="submit" variant="ghost" block disabled={pending}>{pending ? "Validando…" : "Validar código"}</Button>
      </form>
      <p className="small mute">Ingresaron <b className="num">{stats.entered}</b> de <b className="num">{stats.active}</b> · Datos mínimos: sin nombres ni correos.</p>
    </div>
  );
}
