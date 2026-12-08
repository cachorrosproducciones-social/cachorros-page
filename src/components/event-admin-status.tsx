import { Status } from "./ui";

/** Marca de un evento solo cuando se sale de lo normal (cancelado, finalizado, venta pausada). Un evento común no lleva rótulo: no hay estados que elegir. */
export function OrderStatusBadgeForEvent({ status, paused }: { status: string; paused: boolean }) {
  return (
    <span style={{ display: "inline-flex", gap: ".4rem", flexWrap: "wrap", justifyContent: "flex-end" }}>
      {status === "cancelled" ? <Status kind="no">Cancelado</Status> : status === "finished" ? <Status kind="off">Finalizado</Status> : null}
      {paused ? <Status kind="wait">Venta pausada</Status> : null}
    </span>
  );
}
