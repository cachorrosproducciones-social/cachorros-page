/**
 * Una tanda puede cerrarse por cupo, por fecha, o por lo primero que ocurra. «Sin límite de cupo» (solo con fecha de cierre) se guarda
 * como un cupo muy alto en vez de NULL: así la reserva, la confirmación y la protección de cupo de la base siguen funcionando sin cambios.
 * Todo lo que muestre un cupo debe tratar `quota >= UNLIMITED_QUOTA` como «sin límite».
 */
export const UNLIMITED_QUOTA = 1_000_000;
export const isUnlimited = (quota: number) => quota >= UNLIMITED_QUOTA;

const DAY = /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/;

/** «Vende hasta» es un día, sin hora: la tanda vale todo ese día (Córdoba) y deja de valer a la medianoche. Devuelve ese corte como ISO, o null si el día no es válido. */
export function saleEndFromDay(day: string): string | null {
  if (!DAY.test(day)) return null;
  const own = new Date(Date.UTC(Number(day.slice(0, 4)), Number(day.slice(5, 7)) - 1, Number(day.slice(8, 10))));
  if (Number.isNaN(own.getTime()) || own.toISOString().slice(0, 10) !== day) return null; // p. ej. 30 de febrero
  const next = new Date(Date.UTC(Number(day.slice(0, 4)), Number(day.slice(5, 7)) - 1, Number(day.slice(8, 10)) + 1));
  if (Number.isNaN(next.getTime()) || next.toISOString().slice(0, 10) <= day) return null;
  return new Date(`${next.toISOString().slice(0, 10)}T00:00:00-03:00`).toISOString();
}

/** El día que muestra el campo «Vende hasta» para un corte guardado: el último día en que la tanda todavía vale. */
export function dayFromSaleEnd(iso: string): string {
  return new Date(new Date(iso).getTime() - 3 * 3600_000 - 60_000).toISOString().slice(0, 10);
}

export { PAGE_SIZE as TICKETS_PAGE_SIZE } from "./paging";
