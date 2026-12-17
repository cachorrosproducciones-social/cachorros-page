"use client";

import Image from "next/image";
import Link from "next/link";
import * as m from "motion/react-m";
import { MotionScope } from "./motion-provider";
import { useRef, useState, useTransition } from "react";
import { reserveAction } from "@/app/(site)/comprar/[slug]/actions";
import { formatArs } from "@/lib/format";
import { Icon } from "./icons";
import { Button, Status } from "./ui";

const EASE = [0.16, 1, 0.3, 1] as const;

/** Clave de idempotencia por intento: dos toques seguidos o un reenvío devuelven el mismo pedido (REQ-03). No es un secreto. */
function newKey() {
  return globalThis.crypto?.randomUUID?.() ?? `k-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
}

type Props = {
  event: { title: string; when: string; place: string; photo: string | null; photoAlt: string; photoPosition: string };
  eventId: string; batchId: string; batchLabel: string; unitCents: number; maxQty: number; available: number;
};

/** Selección y reserva. El precio, el cupo y el vencimiento los fija el servidor (Postgres): acá solo se propone una cantidad. */
export function CheckoutFlow({ event, eventId, batchId, batchLabel, unitCents, maxQty, available }: Props) {
  const [qty, setQty] = useState(Math.min(2, maxQty));
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const key = useRef(newKey());
  const total = formatArs(qty * unitCents);

  function reserve() {
    setError(null);
    start(async () => {
      const res = await reserveAction({ eventId, batchId, quantity: qty, key: key.current });
      // Solo vuelve si hubo un error; un éxito redirige al pedido.
      if (res?.error) { setError(res.error); key.current = newKey(); }
    });
  }

  return (
    <MotionScope>
    <m.div initial={{ opacity: 0, x: 14 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.22, ease: EASE }} className="checkout">
      <header className="checkout__head">
        <h1 className="display d-l">Tu entrada</h1>
      </header>

      <section className="checkout__event" aria-label="La fecha que estás comprando">
        <div className="cover checkout__cover">
          {event.photo ? <Image src={event.photo} alt={event.photoAlt} fill priority unoptimized sizes="(min-width:900px) 640px, 7rem" style={{ objectFit: "cover", objectPosition: event.photoPosition }} /> : <span className="iris" aria-hidden="true" />}
        </div>
        <div className="checkout__info">
          <h2 className="checkout__name">{event.title}</h2>
          <dl className="facts">
            <div><dt>Cuándo</dt><dd>{event.when}</dd></div>
            <div><dt>Dónde</dt><dd>{event.place}</dd></div>
          </dl>
        </div>
      </section>

      <section className="checkout__order" aria-label="Tu pedido">
        <div className="checkout__row">
          <div>
            <h2 className="h-ui">{batchLabel}</h2>
            <span className="small mute">{formatArs(unitCents)} cada una</span>
          </div>
          {available <= 10 ? <Status kind="warn">Quedan pocas</Status> : null}
        </div>

        <div className="checkout__row">
          <div>
            <span className="label" id="cant">Cantidad</span>
            <span className="small mute checkout__hint">Máximo {maxQty} por pedido</span>
          </div>
          <div className="stepper" role="group" aria-labelledby="cant">
            <button type="button" aria-label="Una menos" disabled={qty <= 1 || pending} onClick={() => setQty((q) => Math.max(1, q - 1))}>−</button>
            <output aria-live="polite" aria-label={`${qty} ${qty === 1 ? "entrada" : "entradas"}`}>{qty}</output>
            <button type="button" aria-label="Una más" disabled={qty >= maxQty || pending} onClick={() => setQty((q) => Math.min(maxQty, q + 1))}>+</button>
          </div>
        </div>

        <div className="checkout__total">
          <div>
            <span className="label">Total</span>
            <span className="small mute num checkout__hint">{qty} × {formatArs(unitCents)}</span>
          </div>
          <span className="display num checkout__amount" aria-live="polite">{total}</span>
        </div>

        {error ? <div role="alert" className="alert"><Icon name="warn" width={26} height={26} /><div>{error}</div></div> : null}
        <Button block variant="hot" disabled={pending} onClick={reserve}>{pending ? "Reservando…" : "Reservar y pagar por transferencia"}</Button>
        <p className="small mute checkout__note">Todavía no se cobra nada. Antes de transferir, revisá las <Link className="link" href="/condiciones">Condiciones de compra</Link>: no hay cambios ni devoluciones.</p>
      </section>

      <section className="checkout__next" aria-labelledby="sigue">
        <h2 id="sigue" className="checkout__kicker">Cómo sigue</h2>
        <ol>
          <li><b>Reservás</b><span>Te guardamos las entradas <strong>30 minutos</strong>, con el precio congelado.</span></li>
          <li><b>Transferís</b><span>Te mostramos los datos de la cuenta y el importe exacto.</span></li>
          <li><b>Subís el comprobante</b><span>Una foto o un PDF de la transferencia.</span></li>
          <li><b>Recibís tu QR</b><span>Cuando producción confirma el pago, lo ves en «Mis entradas».</span></li>
        </ol>
      </section>
    </m.div>
    </MotionScope>
  );
}
