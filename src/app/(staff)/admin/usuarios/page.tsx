import type { Metadata } from "next";
import Link from "next/link";
import { Panel, StaffPage } from "@/components/staff-page";
import { UsersAdmin, type UserRow } from "@/components/users-admin";
import { requireStaff } from "@/lib/auth";

export const metadata: Metadata = { title: "Producción · Usuarios" };
export const dynamic = "force-dynamic";
const PAGE = 50;

export default async function UsersPage({ searchParams }: { searchParams: Promise<{ q?: string; p?: string }> }) {
  const { q = "", p = "1" } = await searchParams;
  const page = Math.max(1, Number.parseInt(p, 10) || 1);
  const { supabase, user } = await requireStaff("/admin/usuarios", ["admin"]);
  const [{ data, error }, { data: events }] = await Promise.all([
    supabase.rpc("admin_list_users", { p_search: q.slice(0, 80) || undefined, p_limit: PAGE, p_offset: (page - 1) * PAGE }),
    supabase.from("events").select("id, title").order("starts_at", { ascending: false }),
  ]);
  if (error) throw new Error(`No se pudieron leer los usuarios: ${error.message}`);
  const rows: UserRow[] = (data ?? []).map((u) => ({ ...u, email: u.email ?? "", roles: (u.roles ?? []) as unknown as UserRow["roles"], orders_count: Number(u.orders_count), tickets_count: Number(u.tickets_count), spent_cents: Number(u.spent_cents) }));
  const total = Number(data?.[0]?.total_count ?? 0);
  const pages = Math.max(1, Math.ceil(total / PAGE));
  const href = (n: number) => `/admin/usuarios?${new URLSearchParams({ ...(q ? { q } : {}), p: String(n) })}`;
  return (
    <StaffPage current="usuarios" title="Usuarios" lead="Compradores y equipo. Desde acá se dan o se quitan los roles de administración, pagos y puerta; cada cambio queda registrado.">
      <Panel>
        <div className="pnl__pad">
          <form method="get" role="search" className="searchbar">
            <div className="field">
              <label htmlFor="q">Buscar por nombre o correo</label>
              <input id="q" name="q" className="input" defaultValue={q} maxLength={80} autoComplete="off" />
            </div>
            <button type="submit" className="btn">Buscar</button>
            {q ? <Link prefetch={false} className="btn btn--ghost" href="/admin/usuarios">Limpiar</Link> : null}
          </form>
          <p className="mute small" role="status">{total} {total === 1 ? "usuario" : "usuarios"}{q ? ` para «${q}»` : ""}.</p>
        </div>
        <UsersAdmin rows={rows} events={events ?? []} me={user.id} />
        {pages > 1 ? (
          <nav className="listfoot" aria-label="Páginas">
            <span>Página {page} de {pages}</span>
            <span className="tools">
              {page > 1 ? <Link prefetch={false} className="btn btn--ghost btn--sm" href={href(page - 1)}>Anterior</Link> : null}
              {page < pages ? <Link prefetch={false} className="btn btn--ghost btn--sm" href={href(page + 1)}>Siguiente</Link> : null}
            </span>
          </nav>
        ) : null}
      </Panel>
    </StaffPage>
  );
}
