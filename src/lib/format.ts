/** Formato para el público. Las fechas se guardan absolutas (ISO/UTC) y se muestran en hora de Córdoba. */
export const TIME_ZONE = "America/Argentina/Cordoba";

/** Centavos enteros → "$ 12.000" (ARS, sin decimales si son cero). */
export function formatArs(cents: number): string {
  if (!Number.isInteger(cents)) throw new RangeError("El importe debe estar en centavos enteros");
  const value = cents / 100;
  const hasDecimals = cents % 100 !== 0;
  const n = new Intl.NumberFormat("es-AR", {
    minimumFractionDigits: hasDecimals ? 2 : 0,
    maximumFractionDigits: hasDecimals ? 2 : 0,
  }).format(value);
  return `$ ${n}`;
}

const parts = (iso: string, opts: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat("es-AR", { timeZone: TIME_ZONE, ...opts }).format(new Date(iso));

export function eventDay(iso: string) {
  return parts(iso, { day: "2-digit" });
}
export function eventMonthShort(iso: string) {
  return parts(iso, { month: "short" }).replace(".", "");
}
export function eventWeekdayShort(iso: string) {
  const w = parts(iso, { weekday: "short" }).replace(".", "");
  return w.charAt(0).toUpperCase() + w.slice(1);
}
export function eventTime(iso: string) {
  return `${parts(iso, { hour: "2-digit", minute: "2-digit", hour12: false })} h`;
}
/** Días de calendario (hora de Córdoba) entre hoy y la fecha: 0 = hoy, 1 = mañana, negativo = ya pasó. */
export function daysUntil(iso: string, now: Date = new Date()): number {
  const day = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: TIME_ZONE, year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
  const a = Date.parse(day(now) + "T00:00:00Z"), b = Date.parse(day(new Date(iso)) + "T00:00:00Z");
  return Math.round((b - a) / 86_400_000);
}
/** "Es hoy" · "Es mañana" · "Faltan 19 días"; null si la fecha ya pasó. */
export function countdownText(iso: string, now: Date = new Date()): string | null {
  const n = daysUntil(iso, now);
  if (n < 0) return null;
  if (n === 0) return "Es hoy";
  if (n === 1) return "Es mañana";
  return `Faltan ${n} días`;
}
/** "sábado 12 de diciembre de 2026, 22:00 h" */
export function eventLong(iso: string) {
  const d = parts(iso, { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  const clean = d.replace(",", "");
  return `${clean.charAt(0).toUpperCase() + clean.slice(1)}, ${eventTime(iso)}`;
}
export function eventMonthYear(iso: string) {
  const m = parts(iso, { month: "long", year: "numeric" });
  return m.charAt(0).toUpperCase() + m.slice(1);
}

/** "22-10-2026" (día del evento en hora de Córdoba, sin hora). */
export function eventDateShort(iso: string) {
  const d = new Intl.DateTimeFormat("en-CA", { timeZone: TIME_ZONE, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(iso));
  const [y, m, day] = d.split("-");
  return `${day}-${m}-${y}`;
}
/** Nombre de un evento en selectores y filtros: "Noche de Salsa y Bachata 22-10-2026" (puede haber eventos con el mismo nombre). */
export function eventLabel(title: string, iso: string) {
  return `${title} ${eventDateShort(iso)}`;
}

/** mm:ss para la cuenta regresiva de la reserva. */
export function formatCountdown(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
}

/** "1 de diciembre" */
export function formatDayMonth(iso: string) {
  return parts(iso, { day: "numeric", month: "long" });
}

/** "24000", "24.000", "24.000,50", "$ 24.000" → centavos enteros. Devuelve null si no se puede interpretar sin ambigüedad. */
export function parseArsToCents(input: string): number | null {
  const s = input.replace(/[\s$]/g, "");
  if (!/^\d{1,3}(\.\d{3})*(,\d{1,2})?$|^\d+(,\d{1,2})?$/.test(s)) return null;
  const [int, dec = ""] = s.replace(/\./g, "").split(",");
  const cents = Number(int) * 100 + Number(dec.padEnd(2, "0"));
  return Number.isSafeInteger(cents) && cents > 0 ? cents : null;
}

/** Fecha local de Córdoba ("2026-12-12T21:10", de un campo datetime-local) → ISO absoluto. Argentina no usa horario de verano: UTC-3 fijo. */
export function cordobaLocalToIso(local: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(local)) return null;
  const d = new Date(`${local}:00-03:00`);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

/** ISO absoluto → valor de un campo datetime-local en hora de Córdoba (UTC-3 fijo). */
export function isoToCordobaLocal(iso: string): string {
  return new Date(new Date(iso).getTime() - 3 * 3600_000).toISOString().slice(0, 16);
}

/** Inicio, en Córdoba, del día más antiguo que todavía se muestra en Mi cuenta. */
export function ticketVisibilityCutoff(now = new Date()): string {
  const today = isoToCordobaLocal(now.toISOString()).slice(0, 10);
  const cutoff = new Date(today + "T00:00:00Z");
  cutoff.setUTCDate(cutoff.getUTCDate() - 2);
  return cordobaLocalToIso(cutoff.toISOString().slice(0, 16))!;
}
