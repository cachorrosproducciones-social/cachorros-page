import { Status } from "./ui";

/** Estado administrativo de un evento (borrador, publicado, cancelado, finalizado) y si la venta está pausada. */
export function OrderStatusBadgeForEvent({ status, paused }: { status: string; paused: boolean }) {
  return (
    <span style={{ display: "inline-flex", gap: ".4rem", flexWrap: "wrap", justifyContent: "flex-end" }}>
      {status === "draft" ? <Status kind="off">Borrador</Status> : status === "published" ? <Status kind="ok">Publicado</Status> : status === "cancelled" ? <Status kind="no">Cancelado</Status> : <Status kind="off">Finalizado</Status>}
      {paused ? <Status kind="wait">Venta pausada</Status> : null}
    </span>
  );
}
