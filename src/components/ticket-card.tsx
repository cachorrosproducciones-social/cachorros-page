import Image from "next/image";
import { Icon } from "./icons";

/** Entrada con QR de ingreso único. El QR es un PNG generado en el servidor con el código opaco del ticket. */
export function TicketCard({ title, when, where, holder, index, total, qrSrc, voidReason }: { title: string; when: string; where: string; holder: string; index: number; total: number; qrSrc: string | null; voidReason?: string | null }) {
  const voided = qrSrc === null;
  return (
    <article className={`ticket ${voided ? "ticket--used" : ""}`.trim()} aria-label={`Entrada ${index} de ${total}`}>
      <div className="ticket__top">
        {voided
          ? <span className="status status--no"><Icon name="no" width={18} height={18} />Anulada</span>
          : <span className="status status--ok"><Icon name="ok" width={18} height={18} />Lista para entrar</span>}
        <h2>{title}</h2>
        <p className="mute"><b>{when}</b><br />{where}</p>
      </div>
      <div className="ticket__tear" aria-hidden="true" />
      <div className="ticket__bot">
        {qrSrc ? (
          <div className="qr">
            <Image src={qrSrc} alt={`Código QR de la entrada ${index} de ${total}`} width={240} height={240} unoptimized style={{ width: "100%", height: "auto", display: "block" }} />
          </div>
        ) : (
          <p role="status" style={{ fontWeight: 700, textAlign: "center" }}>Esta entrada ya no es válida.{voidReason ? ` Motivo: ${voidReason}.` : ""}</p>
        )}
        <p className="small mute">Entrada {index} de {total} · General · {holder}</p>
      </div>
    </article>
  );
}
