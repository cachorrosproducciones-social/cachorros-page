"use client";

import Link from "next/link";
import * as m from "motion/react-m";
import { MotionScope } from "./motion-provider";
import { useRef, useState, useTransition } from "react";
import { reserveAction } from "@/app/(site)/comprar/[slug]/actions";
import { formatArs } from "@/lib/format";
import { Icon } from "./icons";
import { Button } from "./ui";

const EASE = [0.16, 1, 0.3, 1] as const;

/** Clave de idempotencia por intento: dos toques seguidos o un reenvío devuelven el mismo pedido (REQ-03). No es un secreto. */
function newKey() {
  return globalThis.crypto?.randomUUID?.() ?? `k-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
}

/** Selección y reserva. El precio, el cupo y el vencimiento los fija el servidor (Postgres): acá solo se propone una cantidad. */
export function CheckoutFlow({ eventTitle, eventId, batchId, batchLabel, unitCents, maxQty, available, when }: {
  eventTitle: string; eventId: string; batchId: string; batchLabel: string; unitCents: number; maxQty: number; available: number; when: string;
}) {
  const [qty, setQty] = useState(Math.min(2, maxQty));
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const key = useRef(newKey());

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
    <m.div initial={{ opacity: 0, x: 14 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.22, ease: EASE }} className="stack-lg" style={{ maxWidth: 640 }}>
      <h1 className="display d-l">Tu entrada</h1>
      <div className="card stack">
        <div className="tier"><div><h2 className="h-ui">{batchLabel}</h2><span className="small mute">{eventTitle} · {when}</span></div><span className="price">{formatArs(unitCents)}</span></div>
        <hr className="rule" />
        <div className="tier">
          <span className="label" id="cant">Cantidad</span>
          <div className="stepper" role="group" aria-labelledby="cant">
            <button type="button" aria-label="Una menos" disabled={qty <= 1 || pending} onClick={() => setQty((q) => Math.max(1, q - 1))}>−</button>
            <output aria-live="polite" aria-label={`${qty} ${qty === 1 ? "entrada" : "entradas"}`}>{qty}</output>
            <button type="button" aria-label="Una más" disabled={qty >= maxQty || pending} onClick={() => setQty((q) => Math.min(maxQty, q + 1))}>+</button>
          </div>
        </div>
        {available <= 10 ? <p className="small"><b>Quedan pocas entradas.</b></p> : null}
      </div>
      <div className="tier"><span className="mute">Total</span><span className="display d-m num" aria-live="polite">{formatArs(qty * unitCents)}</span></div>
      <p className="small mute">Al reservar, te guardamos las entradas <b>30 minutos</b> para que hagas la transferencia y subas el comprobante. El precio queda congelado.</p>
      {error ? <div role="alert" className="alert"><Icon name="warn" width={26} height={26} /><div>{error}</div></div> : null}
      <Button block disabled={pending} onClick={reserve}>{pending ? "Reservando…" : "Reservar y pagar por transferencia"}</Button>
      <p className="small mute center">Todavía no se cobra nada. Antes de transferir, revisá las <Link className="link" href="/condiciones">Condiciones de compra</Link>: no hay cambios ni devoluciones.</p>
    </m.div>
    </MotionScope>
  );
}
