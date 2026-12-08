"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";
import { reconcileAction } from "@/app/(staff)/admin/actions";
import { formatArs } from "@/lib/format";
import { Icon } from "./icons";
import { Modal } from "./modal";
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

const DECISIONS: { value: Decision; label: string; help: string }[] = [
  { value: "confirmar", label: "Confirmar", help: "El pago está bien: se emiten las entradas y se le avisa al comprador." },
  { value: "observar", label: "Observar · pedir corrección", help: "El comprador vuelve a subir el comprobante. Su cupo sigue reservado." },
  { value: "rechazar", label: "Rechazar", help: "El pedido se cierra sin entradas y se le avisa al comprador." },
];
const SUBMIT_LABEL: Record<Decision, string> = { confirmar: "Confirmar pedido", observar: "Observar pedido", rechazar: "Rechazar pedido" };

/**
 * Pedidos: la lista ocupa todo el ancho y cada fila abre el pedido en una ventana emergente. En «Pendientes», los pedidos con
 * comprobante se concilian ahí mismo (confirmar, observar o rechazar); en «Confirmados» y en los que esperan pago, la ventana es de
 * consulta. Los datos y la decisión viven en Postgres; esta pantalla solo los presenta y los envía.
 * El resultado de una decisión se anuncia fuera de la ventana (que se cierra al guardar), para que no desaparezca con ella.
 */
export function OrdersWorkspace({ rows, section, filtered = false }: { rows: OrderRow[]; section: Section; filtered?: boolean }) {
  const router = useRouter();
  const [openId, setOpenId] = useState<string | null>(null);
  const [result, setResult] = useState<Decision>("confirmar");
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [pending, start] = useTransition();
  const selected = rows.find((r) => r.order_id === openId) ?? null;

  function open(id: string) { setOpenId(id); setError(null); setMessage(""); setResult("confirmar"); }
  function close() { if (!pending) setOpenId(null); }

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!selected || pending) return;
    setError(null);
    start(async () => {
      const res = await reconcileAction({ orderId: selected.order_id, decision: result });
      if (!res.ok) { setError(res.error); return; }
      setMessage(
        res.status === "confirmado" ? `Pedido #${selected.code} confirmado.`
        : res.status === "observado" ? `Pedido #${selected.code} observado: el comprador puede volver a subir el comprobante.`
        : `Pedido #${selected.code} rechazado.`,
      );
      setError(null);
      setOpenId(null);
      router.refresh();
    });
  }

  const decide = selected ? needsDecision(selected) : false;

  return (
    <div className="work">
      {/* El resultado de la última decisión vive afuera de la ventana: la ventana se cierra al guardar. */}
      <div role="status" className="ord__msg">{message ? <><Icon name="ok" width={22} height={22} /><b>{message}</b></> : null}</div>

      <div className="list">
        {rows.length === 0 ? (
          <p className="mute" style={{ padding: "1.5rem" }}>{section === "pendientes" ? (filtered ? "No hay pedidos pendientes con estos filtros." : "No hay pedidos pendientes. Cuando alguien reserve o suba un comprobante, aparece acá.") : (filtered ? "No hay pedidos confirmados con estos filtros." : "Todavía no hay pedidos confirmados.")}</p>
        ) : (
          <ul className="orows">
            {rows.map((r) => (
              <li key={r.order_id}>
                <button type="button" className="row" aria-haspopup="dialog" onClick={() => open(r.order_id)}>
                  <span className="row__who">
                    <b>#{r.code} · {r.buyer_name ?? "Sin nombre"}</b>
                    <small>{r.buyer_email ?? "Sin correo"}</small>
                  </span>
                  <span className="row__what">
                    <span>{r.quantity} × {r.event_title}</span>
                    <small>{hora(r.confirmed_at ?? r.created_at)} h</small>
                  </span>
                  <b className="num row__amt">{formatArs(r.total_cents)}</b>
                  <span className="row__state"><StateBadge row={r} /></span>
                  <Icon name="arrow" width={18} height={18} className="row__chev" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {selected ? (
        <Modal
          size="md"
          dismissOnBackdrop={!decide}
          title={`Pedido #${selected.code}`}
          lead={<StateBadge row={selected} />}
          onClose={close}
          busy={pending}
          footer={decide ? (
            <>
              <Button type="submit" form="decision-form" disabled={pending}>{pending ? "Guardando…" : SUBMIT_LABEL[result]}</Button>
              <Button variant="ghost" onClick={close} disabled={pending}>Cancelar</Button>
            </>
          ) : (
            <Button variant="ghost" onClick={close}>Cerrar</Button>
          )}
        >
          {decide ? (
            <form id="decision-form" className="stack-lg" onSubmit={onSubmit} noValidate aria-label={`Decisión sobre el pedido ${selected.code}`}>
              <Facts row={selected} />
              {selected.last_reason ? <p className="small mute">Última observación: {selected.last_reason}</p> : null}
              <fieldset className="radio" style={{ border: 0, padding: 0, margin: 0 }}>
                <legend className="label" style={{ padding: "0 0 .5rem" }}>Resultado</legend>
                {DECISIONS.map((d) => (
                  <label key={d.value}><input type="radio" name="res" checked={result === d.value} onChange={() => setResult(d.value)} />{d.label}</label>
                ))}
              </fieldset>
              <p className="small mute" aria-live="polite">{DECISIONS.find((d) => d.value === result)!.help}</p>
              {error ? <div role="alert" className="alert"><Icon name="warn" width={26} height={26} /><div>{error}</div></div> : null}
            </form>
          ) : (
            <section className="stack-lg" aria-label={`Detalle del pedido ${selected.code}`}>
              <Facts row={selected} />
              {selected.status === "reservado" ? <p className="mute">Esperando que la persona suba el comprobante. Si no lo hace antes de {hora(selected.expires_at)} h, la reserva vence y se libera el cupo.</p> : null}
            </section>
          )}
        </Modal>
      ) : null}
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
        {row.tickets ? <div><dt>Ingresaron</dt><dd>{row.entered} de {row.tickets}</dd></div> : null}
      </dl>
      {row.has_proof ? (
        <p><a className="btn btn--ghost btn--sm" href={`/api/admin/comprobante/${row.code}`} target="_blank" rel="noopener noreferrer">Ver comprobante (enlace de 60 s)<span className="sr-only"> (se abre en una pestaña nueva)</span></a></p>
      ) : null}
    </>
  );
}
