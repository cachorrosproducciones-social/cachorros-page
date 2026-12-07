"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { applyMatchesAction, previewMatchesAction, type PreviewResult } from "@/app/(staff)/admin/mercadopago/actions";
import { formatArs } from "@/lib/format";
import { Icon } from "./icons";
import { Button, Status } from "./ui";

const LABEL: Record<string, string> = {
  coincide: "Coincide", importe_distinto: "Importe distinto", moneda_distinta: "Moneda distinta", anterior_a_la_reserva: "Anterior a la reserva",
  tipo_no_ingreso: "No es un ingreso", no_encontrado: "No encontrado", sin_operacion: "Sin n.º de operación", ambigua: "Ambigua",
};

/** Cargar un reporte, ver qué coincide de forma inequívoca y confirmarlo a mano. La automatización está desactivada. */
export function MpAssist() {
  const router = useRouter();
  const csv = useRef<string>("");
  const [name, setName] = useState<string | null>(null);
  const [preview, setPreview] = useState<Extract<PreviewResult, { ok: true }> | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();

  async function choose(f: File | undefined) {
    setMsg(null); setPreview(null);
    if (!f) return;
    if (f.size > 1_000_000) { setMsg({ ok: false, text: "El archivo pesa más de 1 MB." }); return; }
    csv.current = await f.text();
    setName(f.name);
    start(async () => {
      const res = await previewMatchesAction({ csv: csv.current });
      if (!res.ok) { setMsg({ ok: false, text: res.error }); return; }
      setPreview(res);
    });
  }

  function apply() {
    setMsg(null);
    start(async () => {
      const res = await applyMatchesAction({ csv: csv.current });
      if (!res.ok) { setMsg({ ok: false, text: res.error }); return; }
      const fail = res.failures.length ? ` No se pudieron confirmar: ${res.failures.map((f) => `#${f.code} (${f.error})`).join("; ")}` : "";
      setMsg({ ok: res.failures.length === 0, text: `${res.applied} pedido(s) confirmado(s).${fail}` });
      setPreview(null); setName(null); csv.current = "";
      router.refresh();
    });
  }

  const matches = preview?.rows.filter((r) => r.verdict === "coincide").length ?? 0;
  return (
    <div className="stack-lg">
      <div className="alert alert--soft"><Icon name="warn" width={26} height={26} /><div className="small"><b>Automatización desactivada.</b> Esta herramienta solo sugiere coincidencias con un reporte de Mercado Pago; confirmás vos. Solo se considera inequívoca la que tiene el mismo número de operación, el importe y la moneda exactos y un movimiento posterior a la reserva. Probada con reportes sintéticos: falta validarla con un reporte real autorizado.</div></div>
      <div className="drop">
        <Icon name="up" width={32} height={32} />
        <label htmlFor="reporte" className="btn btn--sm" style={{ cursor: "pointer" }}>Elegir reporte (.csv)</label>
        <input id="reporte" className="sr" type="file" accept=".csv,text/csv" disabled={pending} onChange={(e) => void choose(e.target.files?.[0])} />
        <span className="small mute">«Todas las transacciones» · hasta 1 MB</span>
        {name ? <b className="small">Elegiste: {name}</b> : null}
      </div>
      {msg ? <div role={msg.ok ? "status" : "alert"} className="alert"><Icon name={msg.ok ? "ok" : "warn"} width={26} height={26} /><div>{msg.text}</div></div> : null}
      {preview ? (
        <div className="stack">
          <p className="small mute">{preview.movements} movimientos leídos{preview.skipped.length ? ` · ${preview.skipped.length} filas omitidas (${preview.skipped.slice(0, 3).map((s) => `línea ${s.line}: ${s.reason}`).join("; ")}${preview.skipped.length > 3 ? "…" : ""})` : ""}.</p>
          {preview.rows.length === 0 ? <p className="mute">No hay pedidos en revisión para cotejar.</p> : (
            <ul style={{ listStyle: "none", padding: 0, margin: 0 }}>
              {preview.rows.map((r) => (
                <li key={r.orderId} style={{ borderTop: "1px solid var(--line)", padding: ".8rem 0", display: "grid", gridTemplateColumns: "1fr auto", gap: ".2rem 1rem" }}>
                  <span><b>#{r.code}</b>{r.amountCents !== null ? <span className="num"> · {formatArs(r.amountCents)}</span> : null}<br /><small className="mute">{r.detail}</small></span>
                  {r.verdict === "coincide" ? <Status kind="ok">{LABEL[r.verdict]}</Status> : <Status kind="warn">{LABEL[r.verdict] ?? r.verdict}</Status>}
                </li>
              ))}
            </ul>
          )}
          <Button block disabled={pending || matches === 0} onClick={apply}>{matches === 0 ? "No hay coincidencias inequívocas" : `Confirmar ${matches} coincidencia(s) inequívoca(s)`}</Button>
        </div>
      ) : null}
    </div>
  );
}
