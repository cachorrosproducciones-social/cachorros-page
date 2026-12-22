import Image from "next/image";
import { Icon } from "./icons";
import { ShareTicket } from "./share-ticket";

/** Entrada con QR de ingreso único. El QR es un PNG generado en el servidor con el código opaco del ticket. */
export function TicketCard({ title, when, where, holder, index, total, qrSrc, voidReason, enteredAt }: { title: string; when: string; where: string; holder: string; index: number; total: number; qrSrc: string | null; voidReason?: string | null; enteredAt?: string | null }) {
  const used = !!enteredAt;
  const voided = qrSrc === null && !used;
  return (
    <article className={`ticket ${voided || used ? "ticket--used" : ""}`.trim()} aria-label={`Entrada ${index} de ${total}`}>
      <div className="ticket__top">
        {used
          ? <span className="status status--no"><Icon name="no" width={18} height={18} />Ya ingresó</span>
          : voided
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
        ) : used ? (
          <p role="status" style={{ fontWeight: 700, textAlign: "center" }}>Este QR ya se utilizó: la persona ya ingresó al evento{enteredAt ? ` el ${new Date(enteredAt).toLocaleString("es-AR", { timeZone: "America/Argentina/Cordoba", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" })} h` : ""}.</p>
        ) : (
          <p role="status" style={{ fontWeight: 700, textAlign: "center" }}>Esta entrada ya no es válida.{voidReason ? ` Motivo: ${voidReason}.` : ""}</p>
        )}
        <p className="small mute">Entrada {index} de {total} · General · {holder}</p>
        {qrSrc && <ShareTicket qrSrc={qrSrc} title={title} when={when} index={index} total={total} />}
      </div>
    </article>
  );
}
