"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { formatArs } from "@/lib/format";
import type { ReceiptData } from "@/lib/receipt/parse";
import { Icon } from "./icons";
import { keepReceipt } from "./keep-receipt";
import { useReceiptReader } from "./use-receipt-reader";

/** Resumen de lo leído, para que la persona lo controle antes de enviar. */
function ReceiptSummary({ data, totalCents }: { data: ReceiptData; totalCents: number }) {
  const [day, time] = (data.date ?? "").split("T");
  return (
    <>
      <dl className="facts" style={{ margin: 0 }} aria-label="Datos leídos del comprobante">
        {data.issuer ? <div><dt>Desde</dt><dd>{data.issuer}</dd></div> : null}
        <div><dt>Importe leído</dt><dd className="num">{data.amountCents ? formatArs(data.amountCents) : "No se pudo leer"}</dd></div>
        <div><dt>Fecha leída</dt><dd className="num">{day ? `${day.split("-").reverse().join("/")}${time ? ` · ${time} h` : ""}` : "No se pudo leer"}</dd></div>
        <div><dt>Números leídos</dt><dd className="num" style={{ overflowWrap: "anywhere" }}>{data.operationIds.join(" · ") || "No se pudo leer"}</dd></div>
      </dl>
      {data.notExecuted ? <div role="alert" className="alert"><Icon name="warn" width={26} height={26} /><div>El comprobante dice que la operación todavía no se ejecutó. Revisá que la transferencia haya salido.</div></div> : null}
      {data.amountCents && data.amountCents !== totalCents ? <div role="alert" className="alert"><Icon name="warn" width={26} height={26} /><div>El importe leído no coincide con el de tu pedido ({formatArs(totalCents)}). Revisá que sea el comprobante correcto.</div></div> : null}
    </>
  );
}

/**
 * El comprobante se lee en el dispositivo y se envían número, importe y fecha. Si el pago no se confirma al momento por su
 * número, el mismo archivo se guarda para que producción lo revise (la persona no lo elige dos veces).
 */
export function ReceiptVerifier({ code, totalCents, retry = false }: { code: string; totalCents: number; retry?: boolean }) {
  const router = useRouter();
  const { data, reading, progress, failed, read } = useReceiptReader();
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [auto, setAuto] = useState(false);
  const [unread, setUnread] = useState(false);
  const busy = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  /** Elegido el archivo: se lee y, si se obtuvo algo, se verifica solo unos segundos después (sin que la persona toque nada). */
  async function pick(f: File) {
    if (timer.current) clearTimeout(timer.current);
    setError(null);
    setUnread(false);
    const result = await read(f);
    if (!result || !(result.operationIds.length || result.amountCents)) { setUnread(true); return; }
    setAuto(true);
    timer.current = setTimeout(() => { void send(result, f); }, 2500);
  }

  async function send(d: ReceiptData, f: File) {
    if (busy.current) return;
    busy.current = true;
    if (timer.current) { clearTimeout(timer.current); timer.current = null; }
    setAuto(false);
    setError(null);
    setSending(true);
    const operationIds = [...new Set(d.operationIds.filter(Boolean))].slice(0, 6);
    try {
      const res = await fetch(`/api/pedidos/${code}/verificacion`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ operationIds, amountCents: d.amountCents ?? null, date: d.date ?? null, source: "lectura" }),
      });
      const body = (await res.json().catch(() => ({}))) as { error?: string; keepFile?: boolean };
      if (!res.ok) { setError(body.error ?? "No pudimos verificar el pago. Probá de nuevo."); return; }
      // Si la subida falla, la pantalla del pedido ofrece adjuntarlo a mano.
      if (body.keepFile) await keepReceipt(code, f, operationIds[0]);
      router.refresh();
    } catch {
      setError("No hay conexión. Probá de nuevo cuando vuelva la señal.");
    } finally {
      busy.current = false;
      setSending(false);
    }
  }

  return (
    <div className="stack-lg">
      <h2 className="h-ui">{retry ? "Revisá los datos y verificá de nuevo" : "Verificá tu pago"}</h2>
      <p className="small mute">Elegí la foto o el PDF del comprobante. Se lee en tu dispositivo. Si el pago se confirma al momento por su número, <b>el archivo no se guarda</b>; si no, lo guardamos para revisarlo, hasta 30 días después del evento.</p>
      <div className="drop">
        <Icon name="up" width={32} height={32} />
        <label htmlFor="lectura" className="btn btn--sm" style={{ cursor: "pointer" }}>Elegir comprobante</label>
        <input id="lectura" className="sr" type="file" accept="image/jpeg,image/png,image/webp,application/pdf" disabled={reading || sending} onChange={(e) => { const f = e.target.files?.[0]; if (f) void pick(f); e.target.value = ""; }} />
        <span className="small mute">La primera lectura puede tardar unos segundos.</span>
      </div>
      {reading ? (
        <div role="status" className="stack">
          <span className="small">Leyendo el comprobante… {progress}%</span>
          <div className="progress" aria-hidden="true"><i style={{ width: `${progress}%` }} /></div>
        </div>
      ) : null}
      {failed || unread ? <div role="alert" className="alert"><Icon name="warn" width={26} height={26} /><div>No pudimos leer ese archivo. Probá con otra foto o con el PDF del comprobante, bien enfocado y completo.</div></div> : null}
      {data ? <ReceiptSummary data={data} totalCents={totalCents} /> : null}
      {error ? <div role="alert" className="alert"><Icon name="warn" width={26} height={26} /><div>{error}</div></div> : null}
      {sending || auto ? (
        <div role="status" className="verifying"><span className="spinner" aria-hidden="true" /><span>{sending ? "Verificando tu pago… no cierres esta pantalla." : "Comprobante leído. Verificando tu pago automáticamente…"}</span></div>
      ) : null}
    </div>
  );
}

/** Mientras se busca el pago: pregunta cada 15 s (hasta 10 min) y actualiza la pantalla cuando cambia algo. */
export function VerificationWatcher({ code, state }: { code: string; state: string }) {
  const router = useRouter();
  useEffect(() => {
    let runs = 0;
    const id = setInterval(async () => {
      if (++runs > 40) { clearInterval(id); return; }
      try {
        const res = await fetch(`/api/pedidos/${code}/verificacion`, { cache: "no-store" });
        const body = (await res.json()) as { state?: string; status?: string };
        if (res.ok && (body.state !== state || body.status !== "en_revision")) router.refresh();
      } catch { /* sin conexión: se intenta en la próxima vuelta */ }
    }, 15_000);
    return () => clearInterval(id);
  }, [code, state, router]);
  return null;
}
