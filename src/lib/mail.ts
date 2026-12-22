import "server-only";
import { formatArs } from "./format";
import { createAdminClient } from "./supabase/admin";

/**
 * Correos transaccionales con bandeja persistente (REQ-09). Las decisiones del negocio encolan avisos en Postgres dentro de
 * su propia transacción, con clave de deduplicación; este módulo los envía con reintentos. Un reintento nunca repite la
 * emisión ni cambia el resultado del pago: solo vuelve a intentar el aviso. Siempre se muestra el estado en la cuenta.
 */

export interface Mail { to: string; subject: string; text: string; html: string; idempotencyKey?: string }

/** Adaptador de envío: Resend en producción, Mailpit en local. */
export interface MailAdapter { name: string; send(mail: Mail): Promise<void> }

const FROM_NAME = "Cachorros Producciones";

/** Local: la API HTTP de Mailpit (el mismo buzón que captura el correo de Auth). */
const mailpit: MailAdapter = {
  name: "mailpit",
  async send(m) {
    const base = process.env.MAILPIT_URL;
    if (!base) throw new Error("Falta MAILPIT_URL");
    const res = await fetch(`${base}/api/v1/send`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ From: { Email: process.env.MAIL_FROM || "no-responder@cachorros.test", Name: FROM_NAME }, To: [{ Email: m.to }], Subject: m.subject, Text: m.text, HTML: m.html }),
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) throw new Error(`Mailpit respondió ${res.status}`);
  },
};

/** Producción: API de Resend. El remitente tiene que ser del dominio verificado. */
const resend: MailAdapter = {
  name: "resend",
  async send(m) {
    const key = process.env.RESEND_API_KEY, from = process.env.MAIL_FROM;
    if (!key || !from) throw new Error("Falta RESEND_API_KEY o MAIL_FROM");
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json", ...(m.idempotencyKey && { "Idempotency-Key": m.idempotencyKey }) },
      body: JSON.stringify({ from: `${FROM_NAME} <${from}>`, to: [m.to], subject: m.subject, text: m.text, html: m.html }),
      signal: AbortSignal.timeout(8000),
    });
    // Solo el código de error de Resend: el mensaje puede incluir la dirección del destinatario y queda en la base.
    if (!res.ok) {
      const body = (await res.json().catch(() => null)) as { name?: string } | null;
      throw new Error(`Resend respondió ${res.status}${body?.name ? ` (${body.name})` : ""}`);
    }
  },
};

/** Sin proveedor configurado: falla de forma explícita (el aviso queda pendiente y visible), no descarta correos en silencio. */
const none: MailAdapter = { name: "none", async send() { throw new Error("Sin proveedor de correo configurado (MAIL_ADAPTER)"); } };

export function mailAdapter(): MailAdapter {
  const name = process.env.MAIL_ADAPTER;
  return name === "resend" ? resend : name === "mailpit" ? mailpit : none;
}

const esc = (s: unknown) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

type Payload = { code?: string; event?: string; quantity?: number; total_cents?: number; reason?: string | null; buyer?: string | null; mode?: string };

/** Destinatario de los avisos a la dueña: la base solo guarda esta marca; la dirección vive en MAIL_OWNER_TO (nunca en el repositorio). */
export const OWNER_RECIPIENT = "owner";

/** Mismos motivos que ve la dueña en el panel (orders-workspace.tsx). */
const REASONS: Record<string, string> = {
  sin_numero: "No se pudo leer ningún número de operación.",
  sin_coincidencia: "Ningún pago recibido tiene ese número de operación.",
  importe_distinto: "El número coincide con un pago de otro importe.",
  varias_coincidencias: "Más de un pago o pedido coincide con ese número.",
  operacion_usada: "Ese pago ya acreditó otro pedido.",
  sin_cupo: "Envío tardío y ya no queda cupo.",
};

/** Plantillas: texto claro, un enlace al pedido, sin QR ni datos bancarios (el QR solo se ve con sesión). */
export function render(template: string, to: string, p: Payload): Mail | null {
  const site = process.env.NEXT_PUBLIC_SITE_URL ?? "http://127.0.0.1:3000";
  const link = `${site}/cuenta/pedidos/${p.code}`;
  const tickets = `${site}/cuenta/entradas`;
  const base = `Pedido #${p.code} · ${p.event ?? ""}`;
  const panel = `${site}/admin`;
  const who = p.buyer ? `${p.buyer} · ` : "";
  const total = p.total_cents != null ? ` Total: ${formatArs(p.total_cents)}.` : "";
  const reviewLines = p.mode === "sugerido"
    ? ["Mercado Pago encontró un pago que podría ser de este pedido y espera que lo confirmes vos."]
    : p.mode === "comprobante"
      ? ["Subieron un comprobante y la verificación automática no está activa: revisá la transferencia en tu cuenta y confirmá el pedido."]
      : ["La verificación automática no pudo decidir sola.", ...(p.reason ? [REASONS[p.reason] ?? "Hay que revisarlo."] : [])];
  const T: Record<string, { subject: string; lines: string[]; cta: [string, string] }> = {
    owner_nueva_reserva: { subject: `Nueva reserva · #${p.code} · ${p.event ?? ""}`, lines: [`${who}reservó entradas para ${p.event ?? "un evento"}.${total}`, "El cupo queda reservado por 30 minutos. Si paga, te avisamos solo si hace falta validar algo a mano."], cta: ["Abrir el panel", panel] },
    owner_revisar_a_mano: { subject: `Validar a mano · #${p.code}`, lines: [`${who}Pedido para ${p.event ?? "un evento"}.${total}`, ...reviewLines], cta: ["Abrir el panel", panel] },
    pago_confirmado: { subject: `Pago confirmado · #${p.code}`, lines: [`Confirmamos tu pago. Tus ${p.quantity ?? ""} entradas ya están en tu cuenta.`, "Entrá con tu sesión y abrí el QR de cada entrada antes de llegar al salón."], cta: ["Ver mis entradas", tickets] },
    pedido_observado: { subject: `Necesitamos una corrección · #${p.code}`, lines: ["No pudimos confirmar tu pago todavía.", `Motivo: ${p.reason ?? "revisá tu comprobante"}.`, "Subí el comprobante de nuevo desde tu pedido. Tu cupo sigue reservado mientras lo resolvemos."], cta: ["Corregir mi comprobante", link] },
    pedido_rechazado: { subject: `No pudimos confirmar tu pago · #${p.code}`, lines: ["No pudimos confirmar tu pago y el pedido quedó rechazado.", ...(p.reason ? [`Motivo: ${p.reason}.`] : []), "Si creés que es un error, escribinos por WhatsApp o Instagram."], cta: ["Ver mi pedido", link] },
  };
  const t = T[template];
  if (!t) return null;
  const text = [base, "", ...t.lines, "", `${t.cta[0]}: ${t.cta[1]}`, "", "Cachorros Producciones"].join("\n");
  const html = `<!doctype html><html lang="es-AR"><body style="margin:0;background:#0a0a0a;color:#f4f4f4;font-family:Arial,Helvetica,sans-serif"><div style="max-width:560px;margin:0 auto;padding:24px"><p style="font-weight:700;letter-spacing:.04em;text-transform:uppercase;margin:0 0 16px">${esc(base)}</p>${t.lines.map((l) => `<p style="line-height:1.5;margin:0 0 12px">${esc(l)}</p>`).join("")}<p style="margin:24px 0"><a href="${esc(t.cta[1])}" style="background:#f4f4f4;color:#0a0a0a;padding:12px 20px;border-radius:999px;text-decoration:none;font-weight:700">${esc(t.cta[0])}</a></p><p style="color:#b4b4b4;font-size:13px">Cachorros Producciones · Córdoba, Argentina</p></div></body></html>`;
  return { to, subject: t.subject, text, html };
}

/** Toma lo pendiente de la bandeja y lo envía. Idempotente y seguro de ejecutar en paralelo (`skip locked` en la base). */
export async function deliverPending(limit = 10): Promise<{ sent: number; failed: number }> {
  const admin = createAdminClient();
  const adapter = mailAdapter();
  const { data: rows, error } = await admin.rpc("claim_emails", { p_limit: limit });
  if (error || !rows) return { sent: 0, failed: 0 };
  let sent = 0, failed = 0;
  for (const row of rows) {
    try {
      const to = row.to_email === OWNER_RECIPIENT ? process.env.MAIL_OWNER_TO?.trim() : row.to_email;
      if (!to) throw new Error("Falta MAIL_OWNER_TO");
      const mail = render(row.template, to, row.payload as Payload);
      if (!mail) throw new Error(`Plantilla desconocida: ${row.template}`);
      await adapter.send({ ...mail, idempotencyKey: `outbox/${row.id}` });
      await admin.rpc("finish_email", { p_id: row.id, p_ok: true });
      sent++;
    } catch (e) {
      await admin.rpc("finish_email", { p_id: row.id, p_ok: false, p_error: e instanceof Error ? e.message : "error" });
      failed++;
    }
  }
  return { sent, failed };
}
