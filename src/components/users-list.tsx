import { formatArs } from "@/lib/format";

export interface UserRow {
  user_id: string; email: string; full_name: string | null; created_at: string; last_sign_in_at: string | null; email_confirmed: boolean;
  orders_count: number; tickets_count: number; spent_cents: number;
}

/** Iniciales para la ficha de cada persona (máximo dos letras). */
const initials = (s: string) => s.replace(/@.*/, "").split(/[\s._-]+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join("") || "?";
const day = (iso: string | null) => (iso ? new Intl.DateTimeFormat("es-AR", { timeZone: "America/Argentina/Cordoba", day: "2-digit", month: "2-digit", year: "numeric" }).format(new Date(iso)) : "—");

/** Cuentas compradoras y sus compras. Solo lectura. */
export function UsersList({ rows }: { rows: UserRow[] }) {
  if (rows.length === 0) return <p className="mute pnl__pad">No hay usuarios que coincidan.</p>;
  return (
    <ul className="lrows" style={{ borderTop: "1px solid var(--line)" }}>
      {rows.map((u) => (
        <li key={u.user_id} className="urow">
          <span className="urow__av" aria-hidden="true">{initials(u.full_name ?? u.email)}</span>
          <div className="urow__top">
            <span className="urow__who">
              <b>{u.full_name ?? "Sin nombre"}</b>
              <small className="urow__mail">{u.email}{u.email_confirmed ? "" : " · correo sin confirmar"}</small>
              <small className="urow__dates">Alta {day(u.created_at)} · último ingreso {day(u.last_sign_in_at)}</small>
            </span>
            <span className="urow__money">
              <b className="num">{formatArs(u.spent_cents)}</b>
              <small>{u.orders_count} pedidos · {u.tickets_count} entradas</small>
            </span>
          </div>
        </li>
      ))}
    </ul>
  );
}
