"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";
import { reconcileAction, verifyNowAction } from "@/app/(staff)/admin/actions";
import { formatArs } from "@/lib/format";
import type { Candidate } from "@/lib/mercadopago/match";
import { formatPhone, whatsappChat } from "@/lib/phone";
import { Icon } from "./icons";
import { Modal } from "./modal";
import { useToast } from "./toast";
import { Button, Status } from "./ui";

export interface OrderRow {
  order_id: string; code: string; buyer_name: string | null; buyer_email: string | null; buyer_phone: string | null; event_title: string; quantity: number; total_cents: number;
  status: string; late: boolean; created_at: string; expires_at: string; declared_at: string | null; has_proof: boolean; last_reason: string | null;
  operation_id: string | null; movement_id: string | null; confirmed_at: string | null; tickets: number; entered: number;
}
export interface CheckRow {
  order_id: string; state: string; reason: string | null; operation_ids: string[]; receipt_amount_cents: number | null; receipt_date: string | null; candidates: Candidate[]; would_confirm: string | null;
}
export type Section = "pendientes" | "confirmados";
type Decision = "confirmar" | "observar" | "rechazar";

const hora = (iso: string) => new Intl.DateTimeFormat("es-AR", { timeZone: "America/Argentina/Cordoba", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date(iso));

const REASONS: Record<string, string> = {
  sin_numero: "No se pudo leer ningún número de operación.",
  sin_coincidencia: "Ningún pago recibido tiene ese número de operación.",
  importe_distinto: "El número coincide con un pago de otro importe.",
  varias_coincidencias: "Más de un pago o pedido coincide con ese número.",
  operacion_usada: "Ese pago ya acreditó otro pedido.",
  sin_cupo: "Envío tardío y ya no queda cupo.",
};

/** Estado con forma + palabra (nunca solo color). */
function StateBadge({ row, check }: { row: OrderRow; check?: CheckRow }) {
  if (row.status === "confirmado") return <Status kind="ok">{byAmount(check) ? "Confirmado por importe" : "Confirmado"}</Status>;
  // Lo que encontró la búsqueda manda, haya o no archivo: es lo que dice si el pedido espera a una persona.
  if (row.status === "en_revision" && check && check.state !== "resuelto") {
    if (check.state === "buscando") return <Status kind="wait">Verificando</Status>;
    if (check.state === "sugerido") return <Status kind="ok">Pago encontrado</Status>;
    return <Status kind="warn">Revisar a mano</Status>;
  }
  if (row.status === "vencido") return <Status kind="warn">{row.late && (row.has_proof || check?.reason === "sin_cupo") ? "Envío tardío sin cupo" : "Cupo liberado"}</Status>;
  if (row.status === "observado") return <Status kind="warn">Observado</Status>;
  if (row.status === "reservado") return <Status kind="wait">Esperando pago</Status>;
  return row.late ? <Status kind="warn">Envío tardío</Status> : <Status kind="wait">En revisión</Status>;
}
const byAmount = (check?: CheckRow) => check?.would_confirm?.startsWith("importe:") === true;

/** Qué tiene que hacer quien revisa, en una frase. null = no hay nada particular que avisar. */
function reviewNotice(row: OrderRow, check?: CheckRow): { title: string; text: string } | null {
  if (row.status === "vencido" && check && check.state !== "resuelto" && !(row.late && row.has_proof)) return { title: "No llegó el archivo y se liberó el cupo.", text: "Si el pago está en la cuenta, podés confirmarlo mientras todavía quede lugar. Si no está, rechazalo." };
  if (row.status !== "en_revision" || !check || check.state === "resuelto") return null;
  if (check.state === "buscando") return { title: "La búsqueda automática sigue en curso.", text: "Podés esperar el resultado o decidir ahora mirando la cuenta." };
  if (check.state === "sugerido") return { title: "Se encontró un pago que coincide.", text: "Revisalo y confirmalo desde «Confirmar con este pago»." };
  return { title: "No se pudo verificar solo: necesita revisión.", text: `${REASONS[check.reason ?? ""] ?? ""}${row.has_proof ? " Mirá el comprobante y la cuenta antes de decidir." : " Todavía no envió el archivo: mirá la cuenta antes de decidir."}`.trim() };
}

const needsDecision = (r: OrderRow, check?: CheckRow) => (r.has_proof || check !== undefined) && (r.status === "en_revision" || r.status === "observado" || r.status === "vencido");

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
export function OrdersWorkspace({ rows, section, filtered = false, checks = [], automatic = false }: { rows: OrderRow[]; section: Section; filtered?: boolean; checks?: CheckRow[]; automatic?: boolean }) {
  const router = useRouter();
  const [openId, setOpenId] = useState<string | null>(null);
  const [result, setResult] = useState<Decision>("confirmar");
  const [error, setError] = useState<string | null>(null);
  const toast = useToast();
  const [pending, start] = useTransition();
  const selected = rows.find((r) => r.order_id === openId) ?? null;
  const checkOf = (id: string) => checks.find((c) => c.order_id === id);
  const check = selected ? checkOf(selected.order_id) : undefined;

  function verifyNow() {
    start(async () => {
      const res = await verifyNowAction();
      if (res.ok) toast.success(res.message, { title: "Búsqueda en Mercado Pago terminada" }); else toast.error(res.error, { title: "No se pudo buscar en Mercado Pago" });
      router.refresh();
    });
  }

  function open(id: string) { setOpenId(id); setError(null); setResult("confirmar"); }
  function close() { if (!pending) setOpenId(null); }

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    decideWith(result);
  }

  function decideWith(decision: Decision, paymentId?: string) {
    if (!selected || pending) return;
    setError(null);
    start(async () => {
      const res = await reconcileAction({ orderId: selected.order_id, decision, paymentId });
      if (!res.ok) { setError(res.error); toast.error(res.error, { title: `No se pudo decidir el pedido #${selected.code}` }); return; }
      if (res.status === "confirmado") toast.success("Se emitieron las entradas y se avisó al comprador.", { title: `Pedido #${selected.code} confirmado` });
      else if (res.status === "observado") toast.warning("El comprador puede volver a subir el comprobante.", { title: `Pedido #${selected.code} observado` });
      else toast.error("Quedó registrado como rechazado.", { title: `Pedido #${selected.code} rechazado` });
      setError(null);
      setOpenId(null);
      router.refresh();
    });
  }

  const decide = selected ? needsDecision(selected, check) : false;
  const notice = selected ? reviewNotice(selected, check) : null;
  const usable = selected && check ? check.candidates.some((c) => c.amountCents === selected.total_cents) : false;

  return (
    <div className="work">
      {automatic && section === "pendientes" ? <p style={{ padding: "0 1.5rem" }}><Button variant="ghost" small onClick={verifyNow} disabled={pending}>Verificar ahora en Mercado Pago</Button></p> : null}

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
                  <span className="row__state"><StateBadge row={r} check={checkOf(r.order_id)} /></span>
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
          lead={<StateBadge row={selected} check={check} />}
          onClose={close}
          busy={pending}
          footer={decide ? (
            <>
              <Button type="submit" form="decision-form" disabled={pending} aria-busy={pending}>{pending ? "Guardando…" : SUBMIT_LABEL[result]}</Button>
              <Button variant="ghost" onClick={close} disabled={pending}>Cancelar</Button>
            </>
          ) : (
            <Button variant="ghost" onClick={close}>Cerrar</Button>
          )}
        >
          {decide ? (
            <form id="decision-form" className="stack-lg" onSubmit={onSubmit} noValidate aria-label={`Decisión sobre el pedido ${selected.code}`}>
              {notice ? <div role="status" className="alert"><Icon name={check?.state === "excepcion" ? "warn" : "wait"} width={26} height={26} /><div><b>{notice.title}</b> {notice.text}</div></div> : null}
              <Facts row={selected} />
              {check ? <Verification check={check} totalCents={selected.total_cents} busy={pending} onPick={(id) => decideWith("confirmar", id)} /> : null}
              {selected.last_reason ? <p className="small mute">Última observación: {selected.last_reason}</p> : null}
              <fieldset className="radio" style={{ border: 0, padding: 0, margin: 0 }}>
                <legend className="label" style={{ padding: "0 0 .5rem" }}>Resultado</legend>
                {DECISIONS.map((d) => (
                  <label key={d.value}><input type="radio" name="res" checked={result === d.value} onChange={() => setResult(d.value)} />{d.label}</label>
                ))}
              </fieldset>
              <p className="small mute" aria-live="polite">{DECISIONS.find((d) => d.value === result)!.help}{result === "confirmar" && usable ? " Si es uno de los pagos de arriba, usá «Confirmar con este pago»: así ese dinero no puede acreditar otro pedido." : ""}</p>
              {error ? <div role="alert" className="alert"><Icon name="warn" width={26} height={26} /><div>{error}</div></div> : null}
            </form>
          ) : (
            <section className="stack-lg" aria-label={`Detalle del pedido ${selected.code}`}>
              {selected.status === "confirmado" && byAmount(check) ? <div role="status" className="alert"><Icon name="warn" width={26} height={26} /><div><b>Se confirmó solo por el importe.</b> El número del comprobante no estaba en Mercado Pago. Conviene revisar el archivo.</div></div> : null}
              <Facts row={selected} />
              {selected.status === "reservado" ? <p className="mute">Esperando que la persona suba el comprobante. Si no lo hace antes de {hora(selected.expires_at)} h, la reserva vence y se libera el cupo.</p> : null}
            </section>
          )}
        </Modal>
      ) : null}
    </div>
  );
}

/** Lo leído del comprobante y lo que la búsqueda encontró en Mercado Pago. */
function Verification({ check, totalCents, busy, onPick }: { check: CheckRow; totalCents: number; busy: boolean; onPick: (paymentId: string) => void }) {
  return (
    <section className="stack" aria-label="Verificación con Mercado Pago">
      <dl className="facts" style={{ margin: 0 }}>
        <div><dt>Números leídos</dt><dd className="num" style={{ overflowWrap: "anywhere" }}>{check.operation_ids.join(" · ") || "Ninguno"}</dd></div>
        {check.receipt_amount_cents ? <div><dt>Importe leído</dt><dd className="num">{formatArs(check.receipt_amount_cents)}</dd></div> : null}
        {check.receipt_date ? <div><dt>Fecha leída</dt><dd className="num">{check.receipt_date.replace("T", " · ")}</dd></div> : null}
      </dl>
      {check.candidates.length ? (
        <>
          <h3 className="label">{check.state === "sugerido" ? "Pago que coincide" : "Pagos recibidos que podrían ser (mirá la cuenta antes de confirmar)"}</h3>
          <ul className="stack">
            {check.candidates.map((c) => (
              <li key={c.id}>
                <span className="num">N.º {c.id} · {formatArs(c.amountCents)} · {hora(c.settledAt)} h</span>{" "}
                {c.amountCents === totalCents
                  ? <Button small variant="ghost" disabled={busy} onClick={() => onPick(c.id)}>Confirmar con este pago</Button>
                  : <small className="mute">No es el importe del pedido.</small>}
              </li>
            ))}
          </ul>
        </>
      ) : null}
    </section>
  );
}

/** Abrir la conversación con la persona: WhatsApp por enlace (sin API) y, si no cargó el número, correo. */
function Contact({ row }: { row: OrderRow }) {
  const hello = `Hola${row.buyer_name ? ` ${row.buyer_name.split(" ")[0]}` : ""}, te escribimos de Cachorros Producciones por tu pedido #${row.code} (${row.event_title}).`;
  const href = row.buyer_phone ? whatsappChat(row.buyer_phone, hello)
    : row.buyer_email ? `mailto:${row.buyer_email}?subject=${encodeURIComponent(`Tu pedido #${row.code}`)}&body=${encodeURIComponent(hello)}` : null;
  if (!href) return null;
  return (
    <p style={{ margin: ".5rem 0 0" }}><a className="btn btn--ghost btn--sm" href={href} target="_blank" rel="noopener noreferrer">{row.buyer_phone ? "Contactar por WhatsApp" : "Contactar por correo"}<span className="sr-only"> (se abre en una pestaña nueva)</span></a></p>
  );
}

function Facts({ row }: { row: OrderRow }) {
  return (
    <>
      <dl className="facts" style={{ margin: 0 }}>
        <div><dt>Comprador</dt><dd>{row.buyer_name ?? "Sin nombre"}{row.buyer_email ? <><br /><small className="mute" style={{ overflowWrap: "anywhere" }}>{row.buyer_email}</small></> : null}<br /><small className="num">{row.buyer_phone ? formatPhone(row.buyer_phone) : "Sin celular cargado"}</small><Contact row={row} /></dd></div>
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
