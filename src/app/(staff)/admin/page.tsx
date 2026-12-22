import type { Metadata } from "next";
import { after } from "next/server";
import Link from "next/link";
import { OrdersFilters, type FilterValues, type Range } from "@/components/orders-filters";
import { OrdersWorkspace, type CheckRow, type OrderRow, type Section } from "@/components/orders-workspace";
import { StaffSide } from "@/components/staff-side";
import { Pager } from "@/components/pager";
import { requireStaff } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { PAGE_SIZE as PAGE } from "@/lib/paging";
import { allow } from "@/lib/rate-limit";
import { purgeOldProofs } from "@/lib/retention";
import { eventLabel } from "@/lib/format";
import { mercadoPago } from "@/lib/mercadopago/config";

export const metadata: Metadata = { title: "Panel · Pedidos" };
export const dynamic = "force-dynamic";

const TZ = "America/Argentina/Cordoba";
const ymd = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
/** Atajos de fecha en hora de Córdoba (hoy, hace 6 días, primer día del mes). Fuera del componente: depende del reloj. */
function presetDates() {
  const now = Date.now();
  const today = ymd(new Date(now));
  return { today, week: ymd(new Date(now - 6 * 864e5)), month: `${today.slice(0, 8)}01` };
}
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SORTS = ["antiguos", "recientes", "importe_desc", "importe_asc"];
const PENDING_STATUSES = [
  { value: "", label: "Todos los pendientes" }, { value: "en_revision", label: "En revisión" }, { value: "revisar", label: "Revisar a mano" }, { value: "observado", label: "Observados" },
  { value: "reservado", label: "Esperando pago" }, { value: "tardio", label: "Vencidos por resolver" },
];

type Params = { seccion?: string; q?: string; evento?: string; estado?: string; rango?: string; desde?: string; hasta?: string; orden?: string; p?: string; filtros?: string };
const RANGE_LABEL: Record<string, string> = { hoy: "Hoy", "7d": "Últimos 7 días", mes: "Este mes" };

/** Pedidos: UNA pantalla (antes «Conciliación» y «Pedidos») con dos secciones, Pendientes y Confirmados, y búsqueda y filtros por dirección. */
export default async function OrdersPage({ searchParams }: { searchParams: Promise<Params> }) {
  const sp = await searchParams;
  const seccion: Section = sp.seccion === "confirmados" ? "confirmados" : "pendientes";
  const q = (sp.q ?? "").trim().slice(0, 80);
  const evento = sp.evento && UUID.test(sp.evento) ? sp.evento : "";
  const estado = seccion === "pendientes" && PENDING_STATUSES.some((s) => s.value && s.value === sp.estado) ? sp.estado! : "";
  // Período: UNA opción a la vez. Los atajos (hoy, 7 días, este mes) se calculan acá, en hora de Córdoba; si no hay atajo,
  // valen las fechas propias de la dirección. Así nunca quedan dos atajos marcados a la vez (el 7 del mes, «7 días» y «este mes» coinciden).
  const { today, week, month } = presetDates();
  const preset = sp.rango && sp.rango in RANGE_LABEL ? sp.rango : "";
  const ownFrom = sp.desde && DATE.test(sp.desde) ? sp.desde : "";
  const ownTo = sp.hasta && DATE.test(sp.hasta) ? sp.hasta : "";
  const rango: Range = preset ? (preset as Range) : ownFrom || ownTo ? "fechas" : "";
  const [desde, hasta] = preset === "hoy" ? [today, today] : preset === "7d" ? [week, today] : preset === "mes" ? [month, today] : [ownFrom, ownTo];
  const orden = SORTS.includes(sp.orden ?? "") ? sp.orden! : "";
  const page = Math.max(1, Number.parseInt(sp.p ?? "1", 10) || 1);

  // Administración y pagos. Sin sesión → ingreso del personal; con sesión sin rol → 404.
  // La limpieza de pedidos vencidos corre EN PARALELO con la validación de sesión y roles (un viaje menos); las lecturas esperan a las dos.
  const expiring = createClient("staff").then((c) => c.rpc("expire_stale_orders")).catch(() => undefined);
  const { supabase, roles } = await requireStaff("/admin", ["admin", "payments"]);
  after(async () => { if (await allow("proofs:purge", 1, 6 * 3_600_000)) await purgeOldProofs(); });
  await expiring;
  const common = { p_search: q || undefined, p_event: evento || undefined, p_from: desde || undefined, p_to: hasta || undefined };
  const [list, counts, events] = await Promise.all([
    supabase.rpc("staff_orders", { p_section: seccion, ...common, p_status: estado || undefined, p_sort: orden || undefined, p_limit: PAGE, p_offset: (page - 1) * PAGE }),
    supabase.rpc("staff_orders_counts", common),
    supabase.from("events").select("id, title, starts_at").order("starts_at", { ascending: false }),
  ]);
  const eventOptions = (events.data ?? []).map((e) => ({ id: e.id, title: eventLabel(e.title, e.starts_at) }));
  if (list.error) throw new Error(`No se pudieron leer los pedidos: ${list.error.message}`);
  const rows = (list.data ?? []) as unknown as OrderRow[];
  const total = Number(list.data?.[0]?.total_count ?? 0);
  const { data: checks } = rows.length
    ? await supabase.from("payment_checks").select("order_id, state, reason, operation_ids, receipt_amount_cents, receipt_date, candidates, would_confirm").in("order_id", rows.map((r) => r.order_id))
    : { data: [] };
  const c = counts.data?.[0];
  const pendientes = Number(c?.pendientes ?? 0), confirmados = Number(c?.confirmados ?? 0);
  const paraRevisar = Number(c?.para_revisar ?? 0), observados = Number(c?.observados ?? 0), reservados = Number(c?.reservados ?? 0), tardios = Number(c?.tardios ?? 0);

  const href = (over: Partial<Params> & { seccion?: string } = {}) => {
    const v: Record<string, string> = { seccion, q, evento, estado, rango: preset, desde: preset ? "" : ownFrom, hasta: preset ? "" : ownTo, orden, p: "", ...over };
    const usp = new URLSearchParams();
    for (const [k, val] of Object.entries(v)) if (val && !(k === "seccion" && val === "pendientes")) usp.set(k, val);
    const s = usp.toString();
    return s ? `/admin?${s}` : "/admin";
  };
  const dirty = Boolean(q || evento || estado || rango || orden);
  const dmy = (d: string) => d.split("-").reverse().join("/");
  const orders = seccion === "pendientes"
    ? [{ value: "", label: "Más antiguos primero" }, { value: "recientes", label: "Más recientes primero" }]
    : [{ value: "", label: "Más recientes primero" }, { value: "antiguos", label: "Más antiguos primero" }];
  orders.push({ value: "importe_desc", label: "Mayor importe" }, { value: "importe_asc", label: "Menor importe" });
  // Filtros activos en palabras, cada uno con la dirección que lo quita (las etiquetas de «Filtrando por»).
  const chips = [
    q ? { label: `«${q}»`, href: href({ q: "" }) } : null,
    evento ? { label: eventOptions.find((e) => e.id === evento)?.title ?? "Evento", href: href({ evento: "" }) } : null,
    estado ? { label: PENDING_STATUSES.find((s) => s.value === estado)?.label ?? estado, href: href({ estado: "" }) } : null,
    rango ? { label: preset ? RANGE_LABEL[preset]! : ownFrom && ownTo ? `Del ${dmy(ownFrom)} al ${dmy(ownTo)}` : ownFrom ? `Desde el ${dmy(ownFrom)}` : `Hasta el ${dmy(ownTo)}`, href: href({ rango: "", desde: "", hasta: "" }) } : null,
    orden ? { label: orders.find((o) => o.value === orden)?.label ?? orden, href: href({ orden: "" }) } : null,
  ].filter((c): c is { label: string; href: string } => c !== null);
  const values: FilterValues = { seccion, q, evento, estado, rango, desde: rango === "fechas" ? ownFrom : "", hasta: rango === "fechas" ? ownTo : "", orden };

  return (
    <div className="dash">
      <StaffSide current="pedidos" isAdmin={roles.includes("admin")} pending={paraRevisar + observados + tardios} />
      <div className="ord">
        <header className="ord__head">
          <h1 className="display d-m">Pedidos</h1>
          <nav className="tabs" aria-label="Secciones de pedidos">
            <Link prefetch={false} href={href({ seccion: "pendientes", estado: "", orden: "", p: "" })} aria-current={seccion === "pendientes" ? "page" : undefined}>Pendientes <span className="tabs__n">{pendientes}</span></Link>
            <Link prefetch={false} href={href({ seccion: "confirmados", estado: "", orden: "", p: "" })} aria-current={seccion === "confirmados" ? "page" : undefined}>Confirmados <span className="tabs__n">{confirmados}</span></Link>
          </nav>
        </header>
        <OrdersFilters
          values={values}
          expanded={sp.filtros === "1"}
          events={eventOptions}
          statuses={seccion === "pendientes" ? PENDING_STATUSES : []}
          orders={orders}
          chips={chips}
          clearHref={seccion === "pendientes" ? "/admin" : "/admin?seccion=confirmados"}
          dirty={dirty}
        />
        <p className="ord__sum mute" role="status">
          {total} {seccion === "pendientes" ? (total === 1 ? "pedido pendiente" : "pedidos pendientes") : (total === 1 ? "pedido confirmado" : "pedidos confirmados")}
          {dirty ? " con estos filtros" : ""}.
          {seccion === "pendientes" && !estado ? ` ${paraRevisar} para revisar · ${observados} observados · ${reservados} esperando pago${tardios ? ` · ${tardios} ${tardios === 1 ? "vencido" : "vencidos"} por resolver` : ""}.` : ""}
        </p>
        {/* La clave reinicia la selección cuando cambia la sección, la página o los filtros */}
        <OrdersWorkspace key={href({ p: String(page) })} rows={rows} section={seccion} filtered={dirty} checks={(checks ?? []) as unknown as CheckRow[]} automatic={mercadoPago() !== null} />
        <Pager page={page} total={total} href={(n) => href({ p: String(n) })} label="Páginas de pedidos" noun="pedidos" />
      </div>
    </div>
  );
}
