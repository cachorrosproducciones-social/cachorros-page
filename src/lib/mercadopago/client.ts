import "server-only";
import type { MpPayment } from "./match";

const PAGE = 50;
const MAX_PAGES = 10;

async function get<T>(apiUrl: string, token: string, path: string): Promise<T> {
  const res = await fetch(`${apiUrl}${path}`, { headers: { Authorization: `Bearer ${token}` }, cache: "no-store", signal: AbortSignal.timeout(10_000) });
  if (!res.ok) throw new Error(`Mercado Pago respondió ${res.status}`); // nunca se registra el cuerpo ni el token
  return (await res.json()) as T;
}

/** Identificador de la cuenta dueña del token: sirve para quedarse solo con lo que ENTRÓ. */
export async function accountId(apiUrl: string, token: string): Promise<string> {
  const me = await get<{ id?: number | string }>(apiUrl, token, "/users/me");
  if (!me.id) throw new Error("Mercado Pago no informó la cuenta");
  return String(me.id);
}

/** Una sola búsqueda por pasada (GET /v1/payments/search), que después se compara contra todos los pedidos pendientes. */
export async function searchPayments(apiUrl: string, token: string, since: Date): Promise<MpPayment[]> {
  const out: MpPayment[] = [];
  const end = new Date().toISOString();
  for (let page = 0; page < MAX_PAGES; page++) {
    const query = new URLSearchParams({ sort: "date_approved", criteria: "desc", range: "date_approved", begin_date: since.toISOString(), end_date: end, limit: String(PAGE), offset: String(page * PAGE) });
    const { results = [] } = await get<{ results?: MpPayment[] }>(apiUrl, token, `/v1/payments/search?${query}`);
    out.push(...results);
    if (results.length < PAGE) break;
  }
  return out;
}
