/**
 * Cuándo le toca a un pedido que espera su pago volver a buscarse en Mercado Pago. Puro y sin red.
 *
 * El programador (GitHub Actions) despierta cada 5 minutos, pero solo se llama a Mercado Pago si algún pedido está «a
 * término». Cuanto más viejo es el pedido, menos seguido se busca: lo reciente se resuelve rápido (Mercado Pago tarda
 * unos 5 minutos en mostrar una transferencia) y lo viejo es casi siempre una excepción que resuelve una persona.
 *
 * Los intervalos van un poco por debajo del múltiplo de 5 minutos para que la demora habitual de GitHub no haga saltear una vuelta.
 */
const MIN = 60_000;

/** Antes de esto no se busca: la pantalla del pedido ya hizo el primer intento al subir el comprobante. */
export const FIRST_CHECK_AFTER_MS = 3 * MIN;

/** Espera entre búsquedas según la edad del pedido (desde que se presentó el comprobante). */
export function intervalFor(ageMs: number): number {
  if (ageMs < 15 * MIN) return 4 * MIN;
  if (ageMs < 120 * MIN) return 9 * MIN;
  return 28 * MIN;
}

export function isDue(check: { createdAt: string | number | Date; lastCheckedAt?: string | number | Date | null }, now: number = Date.now()): boolean {
  const created = new Date(check.createdAt).getTime();
  const age = now - created;
  if (age < FIRST_CHECK_AFTER_MS) return false;
  if (!check.lastCheckedAt) return true; // nunca se buscó: toca apenas pasa la espera mínima
  return now - new Date(check.lastCheckedAt).getTime() >= intervalFor(age);
}
