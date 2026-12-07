"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";
import { reconcileAction } from "@/app/(staff)/admin/actions";
import { formatArs } from "@/lib/format";
import { Field } from "./field";
import { Icon } from "./icons";
import { Button, Status } from "./ui";

export interface OrderRow {
  order_id: string; code: string; buyer_name: string | null; buyer_email: string | null; event_title: string; quantity: number; total_cents: number;
  status: string; late: boolean; created_at: string; expires_at: string; declared_at: string | null; has_proof: boolean; last_reason: string | null;
  operation_id: string | null; movement_id: string | null; confirmed_at: string | null; tickets: number; entered: number;
}
export type Section = "pendientes" | "confirmados";
type Decision = "confirmar" | "observar" | "rechazar";

const hora = (iso: string) => new Intl.DateTimeFormat("es-AR", { timeZone: "America/Argentina/Cordoba", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date(iso));

/** Estado con forma + palabra (nunca solo color). */
function StateBadge({ row }: { row: OrderRow }) {
  if (row.status === "confirmado") return <Status kind="ok">Confirmado</Status>;
  if (row.status === "vencido") return <Status kind="warn">Envío tardío sin cupo</Status>;
  if (row.status === "observado") return <Status kind="warn">Observado</Status>;
  if (row.status === "reservado") return <Status kind="wait">Esperando pago</Status>;
  return row.late ? <Status kind="warn">Envío tardío</Status> : <Status kind="wait">En revisión</Status>;
}
const needsDecision = (r: OrderRow) => r.has_proof && (r.status === "en_revision" || r.status === "observado" || r.status === "vencido");

/**
 * Pedidos: lista a la izquierda y detalle a la derecha. En «Pendientes», los pedidos con comprobante se conciliación acá mismo
 * (confirmar, observar o rechazar); en «Confirmados», el detalle es de consulta. Los datos y la decisión viven en Postgres;
 * esta pantalla solo los presenta y los envía.
 */
export function OrdersWorkspace({ rows, section, firstSelected, filtered = false }: { rows: OrderRow[]; section: Section; firstSelected?: string; filtered?: boolean }) {
  const router = useRouter();
  const [selectedId, setSelectedId] = useState<string | null>(firstSelected ?? rows[0]?.order_id ?? null);
  const [result, setResult] = useState<Decision>("confirmar");
  const [errors, setErrors] = useState<{ movement?: string; reason?: string; form?: string }>({});
  const [message, setMessage] = useState("");
  const [pending, start] = useTransition();
  const selected = rows.find((r) => r.order_id === selectedId) ?? rows[0] ?? null;

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!selected || pending) return;
    const f = new FormData(e.currentTarget);
    const movement = String(f.get("movement") ?? "").trim();
    const amount = String(f.get("amount") ?? "");
    const settledAt = String(f.get("settledAt") ?? "");
    const reason = String(f.get("reason") ?? "").trim();
    const next: typeof errors = {};
    if (result === "confirmar" && movement.length < 4) next.movement = "Cargá el ID del movimiento de la cuenta para confirmar.";
    if (result !== "confirmar" && reason.length < 5) next.reason = "Escribí el motivo: queda en la auditoría y lo ve el comprador.";
    setErrors(next);
    if (Object.keys(next).length) return;

    start(async () => {
      const res = await reconcileAction({ orderId: selected.order_id, decision: result, externalId: movement, amount, settledAt, reason });
      if (!res.ok) { setErrors({ form: res.error }); return; }
      setMessage(
        res.status === "confirmado" ? `Pedido #${selected.code} confirmado.`
        : res.status === "observado" ? `Pedido #${selected.code} observado: el comprador ve tu motivo y puede corregir.`
        : `Pedido #${selected.code} rechazado. Queda registrado con tu justificación.`,
      );
      setErrors({});
      setSelectedId(null);
      router.refresh();
    });
  }

  return (
    <div className="work">
      <div className="list">
        {rows.length === 0 ? (
          <p className="mute" style={{ padding: "1.5rem" }}>{section === "pendientes" ? (filtered ? "No hay pedidos pendientes con estos filtros." : "No hay pedidos pendientes. Cuando alguien reserve o suba un comprobante, aparece acá.") : (filtered ? "No hay pedidos confirmados con estos filtros." : "Todavía no hay pedidos confirmados.")}</p>
        ) : (
          <ul style={{ listStyle: "none", margin: 0, padding: 0 }}>
            {rows.map((r) => (
              <li key={r.order_id}>
                <button type="button" className="row" aria-current={r.order_id === selected?.order_id ? "true" : undefined} onClick={() => { setSelectedId(r.order_id); setErrors({}); setMessage(""); setResult("confirmar"); }}>
                  <span style={{ minWidth: 0 }}><b style={{ overflowWrap: "anywhere" }}>#{r.code} · {r.buyer_name ?? "Sin nombre"}</b><br /><small>{r.quantity} × {r.event_title} · {hora(r.confirmed_at ?? r.created_at)} h</small></span>
                  <span style={{ textAlign: "right" }}><b className="num">{formatArs(r.total_cents)}</b><br /><StateBadge row={r} /></span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {selected && needsDecision(selected) ? (
        <form className="pane" onSubmit={onSubmit} noValidate aria-label={`Decisión sobre el pedido ${selected.code}`} key={selected.order_id}>
          <header><h2 className="h-ui">Pedido #{selected.code}</h2><StateBadge row={selected} /></header>
          <div className="body">
            <Facts row={selected} />
            {selected.last_reason ? <p className="small mute">Última observación: {selected.last_reason}</p> : null}
            <div className="stack">
              <b>Cotejo con la cuenta</b>
              <Field label="ID del movimiento" name="movement" error={errors.movement} hint="Copialo del movimiento real en Mercado Pago. Un movimiento acredita un solo pedido." />
              <Field label="Monto asentado (ARS)" name="amount" inputMode="decimal" defaultValue={String(selected.total_cents / 100)} />
              <Field label="Fecha asentada por la cuenta (hora de Córdoba)" name="settledAt" type="datetime-local" />
            </div>
            <fieldset className="radio" style={{ border: 0, padding: 0, margin: 0 }}>
              <legend className="label" style={{ padding: "0 0 .5rem" }}>Resultado</legend>
              <label><input type="radio" name="res" checked={result === "confirmar"} onChange={() => setResult("confirmar")} />Confirmar</label>
              <label><input type="radio" name="res" checked={result === "observar"} onChange={() => setResult("observar")} />Observar · pedir corrección</label>
              <label><input type="radio" name="res" checked={result === "rechazar"} onChange={() => setResult("rechazar")} />Rechazar</label>
            </fieldset>
            <Field label={<>Justificación <span className="mute">(obligatoria si observás o rechazás)</span></>} name="reason" multiline error={errors.reason} />
            <div className="alert alert--soft"><Icon name="warn" width={26} height={26} /><div className="small">Una coincidencia solo por monto, fecha, imagen o nombre queda en revisión. El importe debe coincidir exacto y el movimiento acredita un solo pedido.</div></div>
            {errors.form ? <div role="alert" className="alert"><Icon name="warn" width={26} height={26} /><div>{errors.form}</div></div> : null}
            <div className="tools">
              <Button type="submit" disabled={pending}>{pending ? "Guardando…" : result === "confirmar" ? "Confirmar" : result === "observar" ? "Observar" : "Rechazar"}</Button>
            </div>
          </div>
        </form>
      ) : selected ? (
        <section className="pane" aria-label={`Detalle del pedido ${selected.code}`} key={selected.order_id}>
          <header><h2 className="h-ui">Pedido #{selected.code}</h2><StateBadge row={selected} /></header>
          <div className="body">
            <Facts row={selected} />
            {selected.status === "reservado" ? <p className="mute">Esperando que la persona suba el comprobante. Si no lo hace antes de {hora(selected.expires_at)} h, la reserva vence y se libera el cupo.</p> : null}
            {selected.has_proof ? (
              <p><a className="btn btn--ghost btn--sm" href={`/api/admin/comprobante/${selected.code}`} target="_blank" rel="noopener noreferrer">Ver comprobante (enlace de 60 s)<span className="sr-only"> (se abre en una pestaña nueva)</span></a></p>
            ) : null}
            {message ? <div role="status" className="small"><b>{message}</b></div> : null}
          </div>
        </section>
      ) : (
        <div className="pane"><div className="body"><div role="status" className="small" style={{ minHeight: "1.4em" }}>{message ? <b>{message}</b> : "Elegí un pedido de la lista."}</div></div></div>
      )}
      {selected && message && needsDecision(selected) ? <div role="status" className="small" style={{ padding: "0 1.5rem 1rem" }}><b>{message}</b></div> : null}
    </div>
  );
}

function Facts({ row }: { row: OrderRow }) {
  return (
    <>
      <dl className="facts" style={{ margin: 0 }}>
        <div><dt>Comprador</dt><dd>{row.buyer_name ?? "Sin nombre"}{row.buyer_email ? <><br /><small className="mute" style={{ overflowWrap: "anywhere" }}>{row.buyer_email}</small></> : null}</dd></div>
        <div><dt>Evento</dt><dd>{row.event_title}</dd></div>
        <div><dt>Entradas</dt><dd>{row.quantity}</dd></div>
        <div><dt>{row.status === "confirmado" ? "Importe" : "Importe a acreditar"}</dt><dd className="num">{formatArs(row.total_cents)}</dd></div>
        <div><dt>Pedido creado</dt><dd>{hora(row.created_at)} h</dd></div>
        {row.confirmed_at ? <div><dt>Confirmado</dt><dd>{hora(row.confirmed_at)} h</dd></div> : null}
        {row.movement_id ? <div><dt>Movimiento acreditado</dt><dd className="num">{row.movement_id}</dd></div> : null}
        {row.operation_id ? <div><dt>N.º de operación declarado</dt><dd className="num">{row.operation_id}</dd></div> : null}
        {row.declared_at ? <div><dt>Hora declarada</dt><dd>{hora(row.declared_at)} h (la declara el cliente)</dd></div> : null}
        {row.tickets ? <div><dt>Ingresaron</dt><dd>{row.entered} de {row.tickets}</dd></div> : null}
      </dl>
      {row.has_proof && needsDecision(row) ? (
        <p><a className="btn btn--ghost btn--sm" href={`/api/admin/comprobante/${row.code}`} target="_blank" rel="noopener noreferrer">Ver comprobante (enlace de 60 s)<span className="sr-only"> (se abre en una pestaña nueva)</span></a></p>
      ) : null}
    </>
  );
}
