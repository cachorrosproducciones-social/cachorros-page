import type { Metadata } from "next";
import Link from "next/link";
import { OrdersFilters, type Preset } from "@/components/orders-filters";
import { OrdersWorkspace, type OrderRow, type Section } from "@/components/orders-workspace";
import { StaffSide } from "@/components/staff-side";
import { requireStaff } from "@/lib/auth";

export const metadata: Metadata = { title: "Panel · Pedidos" };
export const dynamic = "force-dynamic";

const PAGE = 50;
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
  { value: "", label: "Todos los pendientes" }, { value: "en_revision", label: "Para revisar (con comprobante)" }, { value: "observado", label: "Observados" },
  { value: "reservado", label: "Esperando pago" }, { value: "tardio", label: "Envío tardío sin cupo" },
];

type Params = { seccion?: string; q?: string; evento?: string; estado?: string; desde?: string; hasta?: string; orden?: string; p?: string; filtros?: string };

/** Pedidos: UNA pantalla (antes «Conciliación» y «Pedidos») con dos secciones, Pendientes y Confirmados, y búsqueda y filtros por dirección. */
export default async function OrdersPage({ searchParams }: { searchParams: Promise<Params> }) {
  const sp = await searchParams;
  const seccion: Section = sp.seccion === "confirmados" ? "confirmados" : "pendientes";
  const q = (sp.q ?? "").trim().slice(0, 80);
  const evento = sp.evento && UUID.test(sp.evento) ? sp.evento : "";
  const estado = seccion === "pendientes" && PENDING_STATUSES.some((s) => s.value && s.value === sp.estado) ? sp.estado! : "";
  const desde = sp.desde && DATE.test(sp.desde) ? sp.desde : "";
  const hasta = sp.hasta && DATE.test(sp.hasta) ? sp.hasta : "";
  const orden = SORTS.includes(sp.orden ?? "") ? sp.orden! : "";
  const page = Math.max(1, Number.parseInt(sp.p ?? "1", 10) || 1);

  // Administración y pagos. Sin sesión → ingreso del personal; con sesión sin rol → 404.
  const { supabase, roles } = await requireStaff("/admin", ["admin", "payments"]);
  await supabase.rpc("expire_stale_orders");
  const common = { p_search: q || undefined, p_event: evento || undefined, p_from: desde || undefined, p_to: hasta || undefined };
  const [list, counts, events] = await Promise.all([
    supabase.rpc("staff_orders", { p_section: seccion, ...common, p_status: estado || undefined, p_sort: orden || undefined, p_limit: PAGE, p_offset: (page - 1) * PAGE }),
    supabase.rpc("staff_orders_counts", common),
    supabase.from("events").select("id, title").order("starts_at", { ascending: false }),
  ]);
  if (list.error) throw new Error(`No se pudieron leer los pedidos: ${list.error.message}`);
  const rows = (list.data ?? []) as unknown as OrderRow[];
  const total = Number(list.data?.[0]?.total_count ?? 0);
  const c = counts.data?.[0];
  const pendientes = Number(c?.pendientes ?? 0), confirmados = Number(c?.confirmados ?? 0);
  const paraRevisar = Number(c?.para_revisar ?? 0), observados = Number(c?.observados ?? 0), reservados = Number(c?.reservados ?? 0), tardios = Number(c?.tardios ?? 0);
  const pages = Math.max(1, Math.ceil(total / PAGE));

  const href = (over: Partial<Params> & { seccion?: string } = {}) => {
    const v: Record<string, string> = { seccion, q, evento, estado, desde, hasta, orden, p: "", ...over };
    const usp = new URLSearchParams();
    for (const [k, val] of Object.entries(v)) if (val && !(k === "seccion" && val === "pendientes")) usp.set(k, val);
    const s = usp.toString();
    return s ? `/admin?${s}` : "/admin";
  };
  const { today, week, month } = presetDates();
  const presets: Preset[] = [
    { label: "Hoy", href: href({ desde: today, hasta: today }), active: desde === today && hasta === today },
    { label: "Últimos 7 días", href: href({ desde: week, hasta: today }), active: desde === week && hasta === today },
    { label: "Este mes", href: href({ desde: month, hasta: today }), active: desde === month && hasta === today },
  ];
  const dirty = Boolean(q || evento || estado || desde || hasta || orden);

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
          values={{ seccion, q, evento, estado, desde, hasta, orden }}
          expanded={sp.filtros === "1"}
          events={events.data ?? []}
          statuses={seccion === "pendientes" ? PENDING_STATUSES : []}
          presets={presets}
          clearHref={seccion === "pendientes" ? "/admin" : "/admin?seccion=confirmados"}
          dirty={dirty}
        />
        <p className="ord__sum mute" role="status">
          {total} {seccion === "pendientes" ? (total === 1 ? "pedido pendiente" : "pedidos pendientes") : (total === 1 ? "pedido confirmado" : "pedidos confirmados")}
          {dirty ? " con estos filtros" : ""}.
          {seccion === "pendientes" && !estado ? ` ${paraRevisar} para revisar · ${observados} observados · ${reservados} esperando pago${tardios ? ` · ${tardios} con envío tardío` : ""}.` : ""}
        </p>
        {/* La clave reinicia la selección cuando cambia la sección, la página o los filtros */}
        <OrdersWorkspace key={href({ p: String(page) })} rows={rows} section={seccion} filtered={dirty} />
        {pages > 1 ? (
          <nav className="tools ord__pages" aria-label="Páginas">
            {page > 1 ? <Link prefetch={false} className="btn btn--ghost btn--sm" href={href({ p: String(page - 1) })}>Anterior</Link> : null}
            <span className="mute">Página {page} de {pages}</span>
            {page < pages ? <Link prefetch={false} className="btn btn--ghost btn--sm" href={href({ p: String(page + 1) })}>Siguiente</Link> : null}
          </nav>
        ) : null}
      </div>
    </div>
  );
}
