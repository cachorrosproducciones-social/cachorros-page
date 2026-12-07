import type { Metadata } from "next";
import Link from "next/link";
import { Icon } from "@/components/icons";
import { OrderStatusBadge } from "@/components/order-parts";
import { LinkButton } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { formatArs } from "@/lib/format";
import { effectiveStatus, listMyOrders } from "@/lib/orders";

export const metadata: Metadata = { title: "Mi cuenta" };
export const dynamic = "force-dynamic";

export default async function AccountPage({ searchParams }: { searchParams: Promise<{ aviso?: string }> }) {
  const sp = await searchParams;
  const { supabase, user } = await requireUser("/cuenta");
  await supabase.rpc("expire_stale_orders");
  const [{ data: profile }, { data: accepted }, orders] = await Promise.all([
    supabase.from("profiles").select("full_name").maybeSingle(),
    supabase.rpc("has_current_acceptance"),
    listMyOrders(supabase),
  ]);
  return (
    <div className="page" style={{ maxWidth: 640 }}>
      <h1 className="display d-l">Mi cuenta</h1>
      {sp.aviso === "clave-cambiada" ? <div role="status" className="alert"><Icon name="ok" width={26} height={26} /><div><b>Listo.</b> Cambiaste tu contraseña.</div></div> : null}
      <dl className="facts" style={{ margin: 0 }}>
        <div><dt>Nombre</dt><dd>{profile?.full_name ?? "—"}</dd></div>
        <div><dt>Correo</dt><dd>{user.email} · {user.email_confirmed_at ? "confirmado" : "sin confirmar"}</dd></div>
        <div><dt>Condiciones</dt><dd>{accepted ? "Aceptaste las versiones vigentes" : "Pendiente de aceptar"}</dd></div>
      </dl>
      {accepted ? null : <div role="status" className="alert"><Icon name="warn" width={26} height={26} /><div>Para comprar necesitás aceptar las condiciones vigentes. <Link className="link" href="/cuenta/aceptar?next=/cuenta">Aceptar ahora</Link></div></div>}

      <section className="stack" aria-labelledby="t-pedidos">
        <h2 id="t-pedidos" className="h-ui">Mis pedidos</h2>
        {orders.length === 0 ? (
          <p className="mute">Todavía no hiciste ningún pedido. <Link className="link" href="/eventos">Ver la agenda</Link></p>
        ) : (
          <ul style={{ listStyle: "none", padding: 0, margin: 0 }}>
            {orders.map((o) => {
              const ev = Array.isArray(o.events) ? o.events[0] : o.events;
              return (
                <li key={o.code} className="facts" style={{ borderTop: "1px solid var(--line)" }}>
                  <Link href={`/cuenta/pedidos/${o.code}`} prefetch={false} className="row" style={{ textDecoration: "none", display: "grid", gridTemplateColumns: "1fr auto", padding: ".9rem 0", gap: ".25rem 1rem" }}>
                    <span><b>#{o.code} · {ev?.title ?? "Pedido"}</b><br /><small className="mute">{formatArs(o.total_cents)}</small></span>
                    <OrderStatusBadge status={effectiveStatus(o)} />
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <div className="stack">
        <LinkButton prefetch={false} href="/cuenta/entradas" block icon="tix">Mis entradas</LinkButton>
        <LinkButton prefetch={false} href="/cuenta/nueva-clave" variant="ghost" block>Cambiar mi contraseña</LinkButton>
      </div>
      <form action="/auth/logout" method="post"><button type="submit" className="btn btn--ghost btn--block">Cerrar sesión</button></form>
    </div>
  );
}
