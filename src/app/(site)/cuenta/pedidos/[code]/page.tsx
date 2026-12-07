import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Icon } from "@/components/icons";
import { OrderStatusBadge, OrderTimeline } from "@/components/order-parts";
import { PaymentInstructions, ProofUploader, ReservationTimer } from "@/components/proof-panel";
import { CancelOrder } from "@/components/cancel-order";
import { LinkButton } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { eventLong, formatArs } from "@/lib/format";
import { effectiveStatus, getOrderByCode, paymentDetails } from "@/lib/orders";

type Props = { params: Promise<{ code: string }> };

export const metadata: Metadata = { title: "Mi pedido" };
export const dynamic = "force-dynamic";

export default async function OrderPage({ params }: Props) {
  const { code } = await params;
  const { supabase } = await requireUser(`/cuenta/pedidos/${code}`);
  await supabase.rpc("expire_stale_orders"); // marca vencidas las reservas cuyo plazo pasó (idempotente, una sola vez)

  const order = await getOrderByCode(supabase, code); // RLS: solo el titular; otro pedido → null → 404
  if (!order) notFound();

  const status = effectiveStatus(order);
  const ev = Array.isArray(order.events) ? order.events[0] : order.events;
  const items = order.order_items ?? [];
  const qty = items.reduce((n, i) => n + i.quantity, 0);
  const hasProof = (order.payment_proofs ?? []).length > 0;
  const lastDecision = [...(order.reconciliations ?? [])].sort((a, b) => b.decided_at.localeCompare(a.decided_at))[0];
  const pay = paymentDetails();
  const canUpload = status === "reservado" || status === "vencido" || status === "observado";

  return (
    <div className="page" style={{ maxWidth: 640 }}>
      <h1 className="display d-l">Pedido #{order.code}</h1>
      <OrderStatusBadge status={status} late={order.late} />

      {status === "reservado" ? (
        <>
          <ReservationTimer expiresAt={order.expires_at} />
          <h2 className="display d-m">Transferí {formatArs(order.total_cents)}</h2>
          <PaymentInstructions holder={pay.holder} alias={pay.alias} totalCents={order.total_cents} isExample={pay.isExample} />
        </>
      ) : null}

      {status === "vencido" ? (
        <div role="status" className="alert"><Icon name="wait" width={26} height={26} /><div><b>La reserva venció.</b> Las entradas se liberaron. {order.late ? "Recibimos tu comprobante después del vencimiento y no hay cupo: producción lo va a resolver y te avisa." : <>Si ya transferiste, subí el comprobante igual: lo revisamos como envío tardío. Si no, podés <Link className="link" href={ev ? `/eventos/${ev.slug}` : "/eventos"}>volver a elegir</Link>.</>}</div></div>
      ) : null}

      {status === "en_revision" ? (
        <div role="status" className="alert"><Icon name="wait" width={26} height={26} /><div><b>Comprobante recibido.</b> Estamos verificando tu transferencia. {order.late ? "Lo recibimos después del vencimiento y todavía había cupo: lo estamos revisando. " : ""}Te avisamos por correo apenas esté listo. Todavía no hay QR.</div></div>
      ) : null}

      {status === "observado" ? (
        <div role="alert" className="alert"><Icon name="warn" width={26} height={26} /><div><b>Necesitamos una corrección.</b> {lastDecision?.reason ?? "Revisá tu comprobante y subilo de nuevo."}</div></div>
      ) : null}

      {status === "confirmado" ? (
        <div role="status" className="alert"><Icon name="ok" width={26} height={26} /><div><b>Pago confirmado.</b> Ya tenés tus {qty} {qty === 1 ? "entrada" : "entradas"} con su QR. Abrilas antes de llegar al salón.</div></div>
      ) : null}

      {status === "rechazado" || status === "cancelado" || status === "devuelto" ? (
        <div role="alert" className="alert"><Icon name="no" width={26} height={26} /><div><b>{status === "rechazado" ? "No pudimos confirmar el pago." : status === "cancelado" ? "Este pedido se canceló." : "Este pedido se devolvió."}</b> {lastDecision?.reason ?? ""}</div></div>
      ) : null}

      <OrderTimeline status={status} hasProof={hasProof} />

      {canUpload ? <ProofUploader code={order.code} retry={status === "observado" || hasProof} /> : null}

      <dl className="facts" style={{ margin: 0 }}>
        <div><dt>Evento</dt><dd>{ev?.title ?? "—"}</dd></div>
        {ev ? <div><dt>Cuándo</dt><dd>{eventLong(ev.starts_at)}</dd></div> : null}
        <div><dt>Entradas</dt><dd>{qty} × {items[0] ? formatArs(items[0].unit_price_cents) : ""}</dd></div>
        <div><dt>Total</dt><dd className="num">{formatArs(order.total_cents)}</dd></div>
      </dl>
      {hasProof ? <p className="small"><a className="link" href={`/api/admin/comprobante/${order.code}`} target="_blank" rel="noopener noreferrer">Ver el comprobante que subiste</a></p> : null}
      {status === "confirmado" ? <LinkButton href="/cuenta/entradas" block icon="tix" prefetch={false}>Ver mis entradas</LinkButton> : null}
      {status === "reservado" || status === "vencido" ? <CancelOrder orderId={order.id} code={order.code} /> : null}
      <LinkButton href="/cuenta" variant="ghost" block>Volver a mi cuenta</LinkButton>
    </div>
  );
}
