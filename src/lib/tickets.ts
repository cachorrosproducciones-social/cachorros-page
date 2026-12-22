import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import QRCode from "qrcode";
import type { Database } from "./database.types";
import { ticketVisibilityCutoff } from "./format";

type Db = SupabaseClient<Database>;

export interface MyTicket {
  id: string;
  seq: number;
  total: number;
  status: "activo" | "anulado";
  voidReason: string | null;
  eventTitle: string;
  startsAt: string;
  venue: string;
  enteredAt: string | null; // primer ingreso aceptado en la puerta
  qr: string | null; // data URL PNG; null si el ticket está anulado o ya se usó
}

/** Un QR de alto contraste con corrección de errores media. Contiene SOLO el código opaco (nunca datos personales). */
export async function qrDataUrl(code: string): Promise<string> {
  return QRCode.toDataURL(code, { errorCorrectionLevel: "M", margin: 2, width: 480, color: { dark: "#000000", light: "#ffffff" } });
}

/** Entradas del comprador que siguen visibles. El filtro se aplica antes de generar los QR. */
export async function listMyTickets(db: Db, holderId: string): Promise<MyTicket[]> {
  const { data, error } = await db
    .from("tickets")
    .select("id, code, seq, status, void_reason, order_id, events!inner(title, starts_at, venues(name, city))")
    .eq("holder_id", holderId)
    .gte("events.starts_at", ticketVisibilityCutoff())
    .order("issued_at", { ascending: false })
    .order("seq", { ascending: true });
  if (error) throw new Error(`No se pudieron leer las entradas: ${error.message}`);
  const rows = data ?? [];
  const { data: entries } = await db.rpc("my_ticket_entries");
  const entered = new Map((entries ?? []).map((e) => [e.ticket_id, e.entered_at]));
  const perOrder = new Map<string, number>();
  for (const r of rows) perOrder.set(r.order_id, (perOrder.get(r.order_id) ?? 0) + 1);
  return Promise.all(
    rows.map(async (r) => {
      const ev = Array.isArray(r.events) ? r.events[0] : r.events;
      const v = ev && (Array.isArray(ev.venues) ? ev.venues[0] : ev.venues);
      return {
        id: r.id,
        seq: r.seq,
        total: perOrder.get(r.order_id) ?? 1,
        status: r.status,
        voidReason: r.void_reason,
        eventTitle: ev?.title ?? "Evento",
        startsAt: ev?.starts_at ?? "",
        venue: v ? `${v.name}, ${v.city}` : "",
        enteredAt: entered.get(r.id) ?? null,
        qr: r.status === "activo" && !entered.has(r.id) ? await qrDataUrl(r.code) : null,
      } satisfies MyTicket;
    }),
  );
}
