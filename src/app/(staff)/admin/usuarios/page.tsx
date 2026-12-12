import type { Metadata } from "next";
import Link from "next/link";
import { Panel, StaffPage } from "@/components/staff-page";
import { UsersList, type UserRow } from "@/components/users-list";
import { Pager } from "@/components/pager";
import { requireStaff } from "@/lib/auth";
import { PAGE_SIZE as PAGE } from "@/lib/paging";

export const metadata: Metadata = { title: "Producción · Usuarios" };
export const dynamic = "force-dynamic";

export default async function UsersPage({ searchParams }: { searchParams: Promise<{ q?: string; p?: string }> }) {
  const { q = "", p = "1" } = await searchParams;
  const page = Math.max(1, Number.parseInt(p, 10) || 1);
  const { supabase } = await requireStaff("/admin/usuarios", ["admin"]);
  // La base devuelve solo cuentas compradoras (sin ningún rol del equipo).
  const { data, error } = await supabase.rpc("admin_list_users", { p_search: q.slice(0, 80) || undefined, p_limit: PAGE, p_offset: (page - 1) * PAGE });
  if (error) throw new Error(`No se pudieron leer los usuarios: ${error.message}`);
  const rows: UserRow[] = (data ?? []).map((u) => ({ ...u, email: u.email ?? "", orders_count: Number(u.orders_count), tickets_count: Number(u.tickets_count), spent_cents: Number(u.spent_cents) }));
  const total = Number(data?.[0]?.total_count ?? 0);
  const href = (n: number) => `/admin/usuarios?${new URLSearchParams({ ...(q ? { q } : {}), p: String(n) })}`;
  return (
    <StaffPage current="usuarios" title="Usuarios" lead="Las cuentas de quienes compran entradas, con sus compras.">
      <Panel>
        <div className="pnl__pad usr-top">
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
        <UsersList rows={rows} />
        <Pager page={page} total={total} href={href} label="Páginas de usuarios" noun="usuarios" />
      </Panel>
    </StaffPage>
  );
}
