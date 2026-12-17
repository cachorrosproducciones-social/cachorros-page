/**
 * Celular del comprador, para abrir su chat con un enlace wa.me (sin API de WhatsApp). wa.me necesita el número internacional
 * completo y solo dígitos; en Argentina, 54 9 + área sin 0 + número sin 15.
 */
export const PHONE_HINT = "Con código de área, sin 0 ni 15. Por ejemplo: 351 123 4567.";

/** Número listo para wa.me, o null si no se puede saber cuál es. */
export function normalizePhone(input: string): string | null {
  const text = input.trim();
  let d = text.replace(/\D/g, "");
  const international = text.startsWith("+") || d.startsWith("00");
  if (d.startsWith("00")) d = d.slice(2);
  if (international && !d.startsWith("54")) return /^\d{10,15}$/.test(d) ? d : null; // de otro país: se respeta
  if (d.startsWith("54") && d.length >= 12) d = d.slice(2);
  if (d.startsWith("9")) d = d.slice(1); // ningún área empieza con 9
  if (d.startsWith("0")) d = d.slice(1);
  if (d.length === 12) {
    // área + 15 + número: el área tiene 2 dígitos (11), 3 o 4
    const at = (d.startsWith("11") ? [2] : [3, 4]).find((n) => d.slice(n, n + 2) === "15");
    if (at) d = d.slice(0, at) + d.slice(at + 2);
  }
  return /^[1-3]\d{9}$/.test(d) && !d.startsWith("15") ? `549${d}` : null; // «15…» sin área no alcanza
}

/** Para mostrar (y volver a editar) un número guardado. */
export const formatPhone = (digits: string) => (digits.startsWith("549") && digits.length === 13 ? `+54 9 ${digits.slice(3)}` : `+${digits}`);

/** Enlace que abre el chat en el WhatsApp de quien hace clic, con el mensaje ya escrito. */
export const whatsappChat = (digits: string, message: string) => `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
