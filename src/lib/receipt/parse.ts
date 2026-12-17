/**
 * Extrae los datos de un comprobante de transferencia a partir de su TEXTO (lectura óptica o texto del PDF).
 * Es puro: corre igual en el navegador y en las pruebas. Nada de lo que devuelve es una prueba de pago: solo sirve para
 * BUSCAR el movimiento en Mercado Pago, que es quien confirma.
 */
export interface ReceiptData {
  /** Identificadores de la operación tal como figuran (número de operación, COELSA ID, número de transacción…). */
  operationIds: string[];
  amountCents: number | null;
  /** «AAAA-MM-DD» o «AAAA-MM-DDTHH:MM» en hora local del comprobante. */
  date: string | null;
  /** Billetera o banco emisor, si se reconoce. */
  issuer: string | null;
  /** CBU, CVU o alias de la cuenta de destino. */
  destination: string | null;
  /** El comprobante dice que la operación todavía no se ejecutó (p. ej. un DEBIN «INICIADO»). */
  notExecuted: boolean;
}

/** Máximo de identificadores que se envían a verificar. */
export const MAX_OPERATION_IDS = 6;

const plain = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

// Rótulos que preceden a un identificador. Toleran los errores típicos de la lectura óptica («tranferencia», «N.*», «1d de DEBIN»).
const ID_LABELS: RegExp[] = [
  /n\S{0,3}\s*de operacion(?: de mercado pago)?/,
  /numero de operacion(?: de mercado pago)?/,
  /(?:coelsa\s*id|id\s*coelsa)/,
  /codigo de identificacion/,
  /codigo de tran\S*/,
  /(?:numero|codigo|id) de transaccion/,
  /[i1l|]d de debin/,
  /numero de compro\S*/,
  /\bn\S{0,3}\s*(?:de )?comprobante/,
  /\bcomprobante no\b\.?/,
  /\bn\S{0,3}\s*transf\S*/,
  /^\W*comprobante(?=\s*:?\s*\d{6,}\s*$)/,
  /(?:numero|n\S{0,2}) de (?:control|referencia)/,
];

/** Primer código «con pinta de identificador» de un fragmento: letras y números, sin espacios, con al menos 3 dígitos. */
function codeIn(fragment: string): string | null {
  for (const m of fragment.matchAll(/[A-Za-z0-9][A-Za-z0-9-]{3,39}/g)) {
    const value = m[0];
    if ((value.match(/\d/g)?.length ?? 0) >= 3 && !/^\d{1,2}-\d{1,2}-\d{2,4}$/.test(value)) return value;
  }
  return null;
}

function findIds(lines: string[], flat: string[]): string[] {
  const found: string[] = [];
  for (let i = 0; i < flat.length; i++) {
    for (const label of ID_LABELS) {
      const m = flat[i]!.match(label);
      if (!m) continue;
      // Quitar tildes no cambia la cantidad de caracteres visibles, así que la posición sirve sobre la línea original.
      const rest = lines[i]!.normalize("NFC").slice((m.index ?? 0) + m[0].length);
      const value = codeIn(rest) ?? codeIn(lines[i + 1] ?? "") ?? codeIn(lines[i + 2] ?? "");
      if (value && !found.includes(value)) found.push(value);
      break;
    }
  }
  return found.slice(0, MAX_OPERATION_IDS);
}

/** «39.931,00», «250.000», «16600» → centavos. */
function toCents(raw: string): number | null {
  const m = raw.match(/^(\d{1,3}(?:\.\d{3})+|\d+)(?:,(\d{1,2}))?$/);
  if (!m) return null;
  const cents = Number(m[1]!.replace(/\./g, "")) * 100 + Number((m[2] ?? "0").padEnd(2, "0"));
  return Number.isSafeInteger(cents) && cents > 0 && cents <= 2_000_000_000 ? cents : null;
}

const NUMBER = /\d{1,3}(?:\.\d{3})+(?:,\d{1,2})?|\d+(?:,\d{1,2})?/g;

function findAmount(flat: string[]): number | null {
  // 1) Una línea rotulada («Importe», «Monto», «Valor pagado»): el último número de esa línea o de la siguiente.
  for (let i = 0; i < flat.length; i++) {
    if (!/\b(importe|monto|valor|t?nporte)\b/.test(flat[i]!)) continue;
    for (const line of [flat[i]!, flat[i + 1] ?? ""]) {
      const last = line.match(NUMBER)?.at(-1);
      const cents = last ? toCents(last) : null;
      if (cents && cents >= 100) return cents;
    }
  }
  // 2) Sin rótulo: el primer «$ 1.234».
  for (const line of flat) {
    const m = line.match(/\$\s*(\d{1,3}(?:\.\d{3})+(?:,\d{1,2})?|\d+(?:,\d{1,2})?)/);
    const cents = m ? toCents(m[1]!) : null;
    if (cents) return cents;
  }
  return null;
}

const MONTHS = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
const EN_MONTHS: Record<string, number> = { jan: 1, apr: 4, aug: 8, dec: 12 };
const monthNumber = (word: string) => {
  const key = word.slice(0, 3);
  const i = MONTHS.indexOf(key);
  return i >= 0 ? i + 1 : (EN_MONTHS[key] ?? 0);
};

function iso(y: number, m: number, d: number, time: string): string | null {
  if (y < 2000 || y > 2100 || m < 1 || m > 12 || d < 1 || d > 31) return null;
  return `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}${time}`;
}

function timeIn(text: string): string {
  const m = text.match(/\b([01]?\d|2[0-3]):([0-5]\d)(?::[0-5]\d)?\s*(a\.?\s?m\.?|p\.?\s?m\.?)?/);
  if (!m) return "";
  let hour = Number(m[1]);
  const suffix = m[3]?.replace(/[^apm]/g, "");
  if (suffix === "pm" && hour < 12) hour += 12;
  if (suffix === "am" && hour === 12) hour = 0;
  return `T${String(hour).padStart(2, "0")}:${m[2]}`;
}

function findDate(flat: string[]): string | null {
  // Primero la fecha rotulada «Fecha…»; si no, la primera que aparezca (ignorando las de vencimiento).
  const ordered = [...flat.keys()].filter((i) => !/expiracion|vencimiento/.test(flat[i]!));
  ordered.sort((a, b) => Number(/\bfecha\b/.test(flat[b]!)) - Number(/\bfecha\b/.test(flat[a]!)));
  for (const i of ordered) {
    const line = flat[i]!;
    const near = `${line} ${flat[i + 1] ?? ""} ${flat[i + 2] ?? ""}`;
    const time = timeIn(near);
    let m = line.match(/\b(\d{1,2})\s*[/-]\s*(\d{1,2})\s*[/-]?\s*(\d{4})\b/);
    let value = m ? iso(Number(m[3]), Number(m[2]), Number(m[1]), time) : null;
    if (!value) {
      m = line.match(/\b(\d{1,2})\s*(?:de\s+|[/ -])([a-z]{3,})\.?\s*(?:de\s+|[/ -])(\d{4})\b/);
      value = m ? iso(Number(m[3]), monthNumber(m[2]!), Number(m[1]), time) : null;
    }
    if (!value) {
      m = line.match(/\b([a-z]{3,})\.? (\d{1,2}), (\d{4})\b/);
      value = m ? iso(Number(m[3]), monthNumber(m[1]!), Number(m[2]), time) : null;
    }
    if (value) return value;
  }
  return null;
}

const ISSUERS: [RegExp, string][] = [
  [/operacion de mercado pago|^\W*mercado\s*\n\W*pago\b/, "Mercado Pago"],
  [/\bbancor\b/, "Bancor"],
  [/santander/, "Santander"],
  [/\bbna\b|bna\+/, "BNA+"],
  [/bancoestado|cuentarut/, "BancoEstado"],
  [/\bgalicia\b/, "Galicia"],
  [/\bbbva\b/, "BBVA"],
  [/\bbrubank\b/, "Brubank"],
  [/\buala\b/, "Ualá"],
  [/naranja\s*x/, "Naranja X"],
  [/\bmacro\b/, "Macro"],
  [/cuenta\s*dni/, "Cuenta DNI"],
  [/\bmodo\b/, "MODO"],
  [/mercado\s*pago/, "Mercado Pago"],
];

function findDestination(flat: string[], lines: string[]): string | null {
  for (let i = 0; i < flat.length; i++) {
    if (/^\W*alias\b/.test(flat[i]!)) {
      const alias = `${lines[i]!.replace(/^\W*alias\W*/i, "")} ${lines[i + 1] ?? ""}`.match(/[A-Za-z0-9]+(?:\.[A-Za-z0-9]+)+/);
      if (alias) return alias[0];
    }
  }
  // El ÚLTIMO CBU/CVU (22 dígitos) del comprobante: el primero suele ser el de origen.
  const accounts = flat.join("\n").replace(/\bo(?=\d)/g, "0").match(/\b\d{22}\b/g);
  return accounts?.at(-1) ?? null;
}

export function parseReceipt(text: string): ReceiptData {
  const lines = text.normalize("NFC").split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const flat = lines.map(plain);
  const whole = flat.join("\n");
  return {
    operationIds: findIds(lines, flat),
    amountCents: findAmount(flat),
    date: findDate(flat),
    issuer: ISSUERS.find(([re]) => re.test(whole))?.[1] ?? null,
    destination: findDestination(flat, lines),
    notExecuted: /estado\s*:?\s*(iniciad|pendiente|rechazad|anulad)/.test(whole),
  };
}

/** ¿Vale la pena una segunda lectura con otra segmentación? */
export const isIncomplete = (r: ReceiptData) => r.operationIds.length === 0 || r.amountCents === null || r.date === null;

/** Une dos lecturas del mismo comprobante: manda la primera y la segunda solo completa lo que faltó. */
export function mergeReceipts(a: ReceiptData, b: ReceiptData): ReceiptData {
  return {
    operationIds: [...new Set([...a.operationIds, ...b.operationIds])].slice(0, MAX_OPERATION_IDS),
    amountCents: a.amountCents ?? b.amountCents,
    date: a.date ?? b.date,
    issuer: a.issuer ?? b.issuer,
    destination: a.destination ?? b.destination,
    notExecuted: a.notExecuted || b.notExecuted,
  };
}
