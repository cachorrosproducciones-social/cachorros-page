"use client";

import { useEffect, useRef, useState, useTransition, type FormEvent } from "react";
import { soldTicketsAction, ticketQrAction } from "@/app/(staff)/admin/eventos/actions";
import { formatArs } from "@/lib/format";
import { TICKETS_PAGE_SIZE } from "@/lib/batches";
import { Modal } from "./modal";
import { useToast } from "./toast";
import { Button } from "./ui";

const fecha = (iso: string) => new Intl.DateTimeFormat("es-AR", { timeZone: "America/Argentina/Cordoba", day: "2-digit", month: "2-digit", year: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date(iso));

export interface SoldTicket {
  ticket_id: string; holder_name: string | null; holder_email: string; type_name: string; batch_name: string; price_cents: number | null;
  order_code: string; seq: number; code_tail: string; issued_at: string; entered_at: string | null; status: string;
}
type Estado = "" | "activo" | "anulado" | "ingreso";

/**
 * Entradas vendidas de UN evento. Se trae del servidor solo una página de 15 filas por vez (la primera ya viene con la página);
 * al filtrar o cambiar de página se pide esa página puntual, sin recargar el resto del detalle.
 */
type QrView = { qr: string; label: string };

/** Ventana con el QR de una entrada: para mostrarlo, descargarlo o compartirlo de nuevo con quien compró. */
function QrModal({ ticket, onClose }: { ticket: SoldTicket; onClose: () => void }) {
  const toast = useToast();
  const [view, setView] = useState<QrView | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    ticketQrAction(ticket.ticket_id).then((r) => { if (!alive) return; if (r.ok) setView(r); else { setError(r.error); toast.error(r.error, { title: "No se pudo generar el QR" }); } });
    return () => { alive = false; };
  }, [ticket.ticket_id, toast]);
  const holder = ticket.holder_name ?? "Sin nombre";
  const file = `entrada-${ticket.order_code}-${ticket.seq}.png`;
  async function share() {
    if (!view) return;
    const blob = await (await fetch(view.qr)).blob();
    const f = new File([blob], file, { type: "image/png" });
    if (navigator.canShare?.({ files: [f] })) { try { await navigator.share({ files: [f], title: view.label }); } catch { /* cerró el selector */ } return; }
    toast.info("Este navegador no puede compartir imágenes: descargala y mandala por el medio que prefieras.", { title: "Compartir no disponible" });
  }
  return (
    <Modal title="QR de la entrada" lead={view ? view.label : "Cargando…"} onClose={onClose} size="sm"
      footer={view ? (<>
        <a className="btn btn--ghost btn--sm" href={view.qr} download={file}>Descargar</a>
        <Button small onClick={share}>Compartir</Button>
      </>) : undefined}>
      {error ? <p role="alert" className="err">{error}</p> : !view ? <p className="mute" role="status">Generando el QR…</p> : (
        <div style={{ display: "grid", gap: ".75rem", justifyItems: "center", textAlign: "center" }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={view.qr} alt={`QR de la entrada ${ticket.seq} de ${holder}`} width={280} height={280} style={{ background: "#fff", borderRadius: ".75rem", maxWidth: "100%", height: "auto" }} />
          <p style={{ margin: 0 }}><b>{holder}</b><br /><small className="mute">Pedido #{ticket.order_code} · …{ticket.code_tail}</small></p>
          {ticket.entered_at ? <p className="mute small" role="status">Esta entrada ya ingresó: si se escanea de nuevo, la puerta la va a marcar como usada.</p> : null}
        </div>
      )}
    </Modal>
  );
}

export function EventTickets({ eventId, initialRows, initialTotal }: { eventId: string; initialRows: SoldTicket[]; initialTotal: number }) {
  const toast = useToast();
  const [rows, setRows] = useState(initialRows);
  const [total, setTotal] = useState(initialTotal);
  const [page, setPage] = useState(1);
  const [applied, setApplied] = useState<{ estado: Estado; q: string }>({ estado: "", q: "" });
  const [error, setError] = useState<string | null>(null);
  const [qrFor, setQrFor] = useState<SoldTicket | null>(null);
  const [pending, start] = useTransition();
  const seq = useRef(0);
  const top = useRef<HTMLElement>(null);
  const pages = Math.max(1, Math.ceil(total / TICKETS_PAGE_SIZE));

  function load(next: { estado: Estado; q: string }, p: number) {
    const mine = ++seq.current;
    setError(null);
    start(async () => {
      const res = await soldTicketsAction({ eventId, estado: next.estado, q: next.q, page: p });
      if (mine !== seq.current) return; // llegó una respuesta vieja
      if (!res.ok) { setError(res.error); toast.error(res.error, { title: "No se pudo cargar la lista" }); return; }
      setRows(res.rows as SoldTicket[]); setTotal(res.total); setPage(p); setApplied(next);
      top.current?.scrollIntoView({ block: "nearest" });
    });
  }

  function onFilter(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    load({ estado: String(f.get("estado") ?? "") as Estado, q: String(f.get("q") ?? "").trim() }, 1);
  }

  const from = total === 0 ? 0 : (page - 1) * TICKETS_PAGE_SIZE + 1;
  const to = Math.min(total, page * TICKETS_PAGE_SIZE);
  return (
    <section className="pnl" id="entradas" aria-labelledby="entradas-t" ref={top}>
      <div className="pnl__head"><h2 className="pnl__title" id="entradas-t">Entradas vendidas</h2></div>
      <div className="pnl__pad">
        <p className="mute small">Quién compró, a qué tanda y si ya entró. En la lista el código del QR se muestra solo con sus últimos 6 caracteres; «Ver QR» abre la entrada completa para reenviarla.</p>
        <form onSubmit={onFilter} role="search" className="filters">
          <div className="field"><label htmlFor="f-st">Estado de la entrada</label>
            <select id="f-st" name="estado" className="input" defaultValue=""><option value="">Todos</option><option value="activo">Activas</option><option value="ingreso">Ya ingresaron</option><option value="anulado">Anuladas</option></select></div>
          <div className="field"><label htmlFor="f-q">Comprador o pedido</label>
            <input id="f-q" name="q" className="input" maxLength={80} autoComplete="off" placeholder="Nombre, correo o código" /></div>
          <button type="submit" className="btn btn--sm" disabled={pending}>Filtrar</button>
        </form>
        <p className="mute small" role="status">{pending ? "Buscando…" : total === 0 ? "0 entradas." : `${total} ${total === 1 ? "entrada" : "entradas"} · mostrando ${from}–${to}.`}</p>
        {error ? <p role="alert" className="err">{error}</p> : null}
      </div>
      {rows.length === 0 ? <p className="mute pnl__pad">{applied.estado || applied.q ? "No hay entradas con ese filtro." : "Todavía no se vendió ninguna entrada."}</p> : (
        <ul className="tix-list" aria-busy={pending}>
          {rows.map((t) => (
            <li key={t.ticket_id} className="tix-row">
              <span style={{ minWidth: 0 }}>
                <b style={{ overflowWrap: "anywhere" }}>{t.holder_name ?? "Sin nombre"}</b><br />
                <small className="mute" style={{ overflowWrap: "anywhere" }}>{t.holder_email}</small>
              </span>
              <span style={{ minWidth: 0 }}>
                <b>{t.batch_name}</b><br />
                <small className="mute">{t.type_name} · {t.price_cents !== null ? formatArs(t.price_cents) : "—"}</small>
              </span>
              <span>
                <small className="mute">Pedido #{t.order_code} · entrada {t.seq} · …{t.code_tail}</small><br />
                <small className="mute">Emitida {fecha(t.issued_at)} h{t.entered_at ? ` · ingresó ${fecha(t.entered_at)} h` : ""}</small>
              </span>
              <span className="tix-end">
                <span className={`status ${t.status === "anulado" ? "status--no" : t.entered_at ? "status--wait" : "status--ok"}`}>{t.status === "anulado" ? "Anulada" : t.entered_at ? "Ya ingresó" : "Activa"}</span>
                {t.status !== "anulado" ? <Button small variant="ghost" onClick={() => setQrFor(t)} aria-label={`Ver QR de la entrada ${t.seq} del pedido ${t.order_code}`}>Ver QR</Button> : null}
              </span>
            </li>
          ))}
        </ul>
      )}
      {pages > 1 ? (
        <nav className="listfoot" aria-label="Páginas de entradas">
          <span>Página {page} de {pages}</span>
          <span className="tools">
            <Button small variant="ghost" disabled={pending || page <= 1} onClick={() => load(applied, page - 1)}>Anterior</Button>
            <Button small variant="ghost" disabled={pending || page >= pages} onClick={() => load(applied, page + 1)}>Siguiente</Button>
          </span>
        </nav>
      ) : null}
      {qrFor ? <QrModal ticket={qrFor} onClose={() => setQrFor(null)} /> : null}
    </section>
  );
}
