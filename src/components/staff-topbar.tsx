import { getStaffUser } from "@/lib/supabase/server";
import { Brand } from "./brand";

/**
 * Barra superior SOLO para las pantallas del personal que no tienen panel lateral: la puerta del escáner y el ingreso del personal.
 * El panel de administración no la usa: su logo y «Cerrar sesión» están en el panel lateral y el contenido ocupa todo el alto.
 */
export async function StaffTopbar({ logout = true, logoutTo = "/admin/ingresar", station = false }: { logout?: boolean; logoutTo?: string; station?: boolean }) {
  const { user } = logout && !station ? await getStaffUser() : { user: null };
  return (
    <header className="appbar">
      <Brand href="/" prefetch={false} />
      <div className="tools">
        {user || station ? (
          <form action={station ? "/puerta/salir" : "/admin/salir"} method="post">
            <input type="hidden" name="next" value={logoutTo} />
            <button type="submit" className="btn btn--ghost btn--sm">Cerrar sesión</button>
          </form>
        ) : null}
      </div>
    </header>
  );
}
