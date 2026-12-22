"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { formatArs, formatCountdown } from "@/lib/format";
import { Icon } from "./icons";
import { useReceiptReader } from "./use-receipt-reader";
import { Button } from "./ui";

const MAX_BYTES = 5 * 1024 * 1024;

/** Cuenta regresiva basada en el vencimiento DEL SERVIDOR (no en un reloj propio). Texto, no animación. */
export function ReservationTimer({ expiresAt }: { expiresAt: string }) {
  const router = useRouter();
  const [left, setLeft] = useState(() => Math.max(0, Math.floor((new Date(expiresAt).getTime() - Date.now()) / 1000)));
  const fired = useRef(false);
  useEffect(() => {
    const id = setInterval(() => {
      const s = Math.max(0, Math.floor((new Date(expiresAt).getTime() - Date.now()) / 1000));
      setLeft(s);
      if (s === 0 && !fired.current) { fired.current = true; router.refresh(); } // el servidor confirma el vencimiento
    }, 1000);
    return () => clearInterval(id);
  }, [expiresAt, router]);
  return (
    <div className="timer" role="timer" aria-label="Tiempo restante de la reserva">
      <Icon name="wait" />
      <div><b suppressHydrationWarning>{formatCountdown(left)}</b><div className="small">para completar el pago.</div></div>
    </div>
  );
}

/** Datos de transferencia con copiado de un toque. Los reales llegan del entorno del servidor. */
export function PaymentInstructions({ holder, alias, totalCents, isExample }: { holder: string; alias: string; totalCents: number; isExample: boolean }) {
  const [copied, setCopied] = useState<string | null>(null);
  const copy = useCallback(async (key: string, text: string) => {
    try { await navigator.clipboard.writeText(text); setCopied(key); setTimeout(() => setCopied(null), 2000); } catch { setCopied(`no:${key}`); }
  }, []);
  return (
    <>
      <div className="card" role="group" aria-label="Datos para transferir">
        <div className="copyrow"><div><span className="copyrow__k">Titular</span><span className="copyrow__v" style={{ font: "700 1.1rem/1.2 var(--f-ui)" }}>{holder}</span></div></div>
        <div className="copyrow"><div><span className="copyrow__k">Alias</span><span className="copyrow__v">{alias}</span></div><Button variant="ghost" small icon="copy" onClick={() => copy("alias", alias)} aria-label="Copiar alias">Copiar</Button></div>
        <div className="copyrow"><div><span className="copyrow__k">Importe exacto</span><span className="copyrow__v">{formatArs(totalCents)}</span></div><Button variant="ghost" small icon="copy" onClick={() => copy("monto", String(totalCents / 100))} aria-label="Copiar importe">Copiar</Button></div>
      </div>
      <div role="status" className="small" style={{ minHeight: "1.4em" }}>
        {copied && !copied.startsWith("no:") ? <b>Copiado.</b> : null}
        {copied?.startsWith("no:") ? "No pudimos copiar. Seleccioná el texto y copialo a mano." : null}
      </div>
    </>
  );
}

type State = { kind: "idle" } | { kind: "uploading"; progress: number } | { kind: "error"; message: string } | { kind: "done" };

/**
 * Carga del comprobante con progreso REAL (XHR). El cliente solo hace una verificación previa de tamaño por comodidad:
 * el servidor revisa el contenido (tipo real y archivo completo) y es quien decide.
 */
export function ProofUploader({ code, retry = false }: { code: string; retry?: boolean }) {
  const router = useRouter();
  const [file, setFile] = useState<File | null>(null);
  const [state, setState] = useState<State>({ kind: "idle" });
  const [operationId, setOperationId] = useState("");
  const { reading, read } = useReceiptReader();

  function choose(f: File | undefined) {
    if (!f) return;
    if (f.size > MAX_BYTES) { setFile(null); setState({ kind: "error", message: "El archivo pesa más de 5 MB. Sacale una captura más liviana o comprimilo." }); return; }
    setFile(f);
    setState({ kind: "idle" });
    // Lectura en el dispositivo para completar el número; si falla o tarda, el envío sigue igual.
    void read(f).then((r) => {
      const found = r?.operationIds.find((id) => /^[0-9A-Za-z._-]{4,40}$/.test(id));
      if (found) setOperationId((current) => current || found);
    });
  }

  function send() {
    if (!file) return;
    const form = new FormData();
    form.set("file", file);
    if (operationId.trim()) form.set("operationId", operationId.trim());
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `/api/pedidos/${code}/comprobante`);
    xhr.upload.onprogress = (e) => { if (e.lengthComputable) setState({ kind: "uploading", progress: Math.round((e.loaded / e.total) * 100) }); };
    xhr.onerror = () => setState({ kind: "error", message: "No hay conexión. El archivo no se guardó: probá de nuevo cuando vuelva la señal." });
    xhr.onload = () => {
      if (xhr.status === 200) { setState({ kind: "done" }); router.refresh(); return; }
      let message = "No pudimos subir el comprobante. El archivo no se guardó. Probá de nuevo.";
      try { message = JSON.parse(xhr.responseText).error ?? message; } catch { /* respuesta no JSON */ }
      setState({ kind: "error", message });
    };
    setState({ kind: "uploading", progress: 0 });
    xhr.send(form);
  }

  const busy = state.kind === "uploading";
  return (
    <div className="stack-lg">
      <h2 className="h-ui">{retry ? "Subí el comprobante de nuevo" : "Subí el comprobante"}</h2>
      <div className="drop">
        <Icon name="up" width={32} height={32} />
        <label htmlFor="comprobante" className="btn btn--sm" style={{ cursor: "pointer" }}>Elegir archivo</label>
        <input id="comprobante" className="sr" type="file" accept="image/jpeg,image/png,application/pdf" disabled={busy} onChange={(e) => choose(e.target.files?.[0])} />
        <span className="small mute">JPG, PNG o PDF · hasta 5 MB</span>
        {file ? <b className="small">Elegiste: {file.name}</b> : null}
      </div>
      <div className="field">
        <label htmlFor="operacion">Número de operación <span className="mute">(opcional)</span></label>
        <input id="operacion" className="input" value={operationId} onChange={(e) => setOperationId(e.target.value)} disabled={busy} autoComplete="off" spellCheck={false} maxLength={40} aria-describedby="operacion-h" />
        <span id="operacion-h" className="hint">{reading ? "Leyendo el comprobante…" : "Lo ves en tu comprobante. Ayuda a verificar tu pago más rápido."}</span>
      </div>
      {state.kind === "uploading" ? (
        <div role="status" className="stack">
          <span className="small">Subiendo comprobante… {state.progress}%</span>
          <div className="progress" aria-hidden="true"><i style={{ width: `${state.progress}%` }} /></div>
        </div>
      ) : null}
      {state.kind === "done" ? <div role="status" className="alert"><Icon name="ok" width={26} height={26} /><div><b>Comprobante recibido.</b> Estamos verificando tu transferencia.</div></div> : null}
      {state.kind === "error" ? <div role="alert" className="alert"><Icon name="warn" width={26} height={26} /><div>{state.message}</div></div> : null}
      <Button block disabled={!file || busy} aria-busy={busy} onClick={send}>{busy ? "Enviando…" : state.kind === "error" && file ? "Reintentar subida" : "Enviar comprobante"}</Button>
    </div>
  );
}
