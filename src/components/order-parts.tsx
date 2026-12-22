import type { OrderStatus } from "@/lib/orders";
import { Status } from "./ui";

export function OrderStatusBadge({ status, late }: { status: OrderStatus; late?: boolean }) {
  switch (status) {
    case "reservado": return <Status kind="wait">Reservado</Status>;
    case "en_revision": return <Status kind="wait">{late ? "En revisión · envío tardío" : "En revisión"}</Status>;
    case "confirmado": return <Status kind="ok">Confirmado</Status>;
    case "observado": return <Status kind="warn">Observado</Status>;
    case "vencido": return <Status kind="off">{late ? "Vencido · envío tardío" : "Vencido"}</Status>;
    case "rechazado": return <Status kind="no">Rechazado</Status>;
    case "cancelado": return <Status kind="no">Cancelado</Status>;
    case "devuelto": return <Status kind="off">Devuelto</Status>;
  }
}

type Step = "done" | "now" | "next";

/** Línea de tiempo del pedido: círculos llenos/vacíos y palabras (no depende del color). */
export function OrderTimeline({ status, hasProof, automatic = false, live = false }: { status: OrderStatus; hasProof: boolean; automatic?: boolean; live?: boolean }) {
  const reviewed = status === "confirmado";
  const steps: { t: string; d: string; s: Step }[] = [
    { t: "Reservado", d: "Guardamos tus entradas con el precio congelado.", s: "done" },
    { t: automatic ? "Comprobante presentado" : "Comprobante recibido", d: automatic ? "Elegí la foto o el PDF: se lee en tu dispositivo." : "Subí una foto o PDF de la transferencia.", s: hasProof ? "done" : status === "reservado" ? "now" : "next" },
    { t: "En revisión", d: automatic ? "Buscamos el movimiento real en la cuenta." : "Producción compara con el movimiento real de la cuenta.", s: reviewed ? "done" : status === "en_revision" || status === "observado" ? "now" : "next" },
    { t: "Entradas listas", d: "Vas a ver tus QR en «Mis entradas».", s: reviewed ? "now" : "next" },
  ];
  return (
    <ol className="steps" aria-label="Avance del pedido">
      {steps.map((x) => (
        <li key={x.t} data-s={x.s} data-live={live && x.s === "now" ? "" : undefined} aria-current={x.s === "now" ? "step" : undefined}><div><b>{x.t}</b><span className="small mute">{x.d}</span></div></li>
      ))}
    </ol>
  );
}
