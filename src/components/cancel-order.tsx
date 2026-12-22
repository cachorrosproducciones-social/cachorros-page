"use client";

import { useState, useTransition } from "react";
import { cancelOrderAction } from "@/app/(site)/cuenta/pedidos/[code]/actions";
import { Icon } from "./icons";
import { Button } from "./ui";

/** Cancelar la propia reserva (antes de enviar comprobante): libera el cupo. Pide confirmación. */
export function CancelOrder({ orderId, code }: { orderId: string; code: string }) {
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  function cancel() {
    setError(null);
    start(async () => {
      const res = await cancelOrderAction({ orderId, code });
      if (res?.error) setError(res.error); // un éxito redirige al pedido
    });
  }

  if (!confirming) return <Button variant="ghost" block onClick={() => setConfirming(true)}>Cancelar este pedido</Button>;
  return (
    <div className="card stack" role="group" aria-label="Confirmar cancelación">
      <p><b>¿Cancelar el pedido #{code}?</b> Se liberan tus entradas. Si ya transferiste, no canceles: subí el comprobante.</p>
      {error ? <div role="alert" className="alert"><Icon name="warn" width={26} height={26} /><div>{error}</div></div> : null}
      <div className="tools"><Button onClick={cancel} disabled={pending} aria-busy={pending}>{pending ? "Cancelando…" : "Sí, cancelar"}</Button><Button variant="ghost" onClick={() => setConfirming(false)} disabled={pending}>No, volver</Button></div>
    </div>
  );
}
