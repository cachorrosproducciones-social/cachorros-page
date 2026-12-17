import type { Metadata } from "next";
import { Icon } from "@/components/icons";
import { PhoneForm } from "@/components/phone-form";
import { TicketCard } from "@/components/ticket-card";
import { LinkButton } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { eventLong } from "@/lib/format";
import { listMyTickets } from "@/lib/tickets";

export const metadata: Metadata = { title: "Mi cuenta" };
export const dynamic = "force-dynamic";

export default async function AccountPage({ searchParams }: { searchParams: Promise<{ aviso?: string }> }) {
  const { supabase, user } = await requireUser("/cuenta");
  const [sp, { data: profile }, tickets] = await Promise.all([
    searchParams,
    supabase.from("profiles").select("full_name, phone").eq("id", user.id).maybeSingle(),
    listMyTickets(supabase, user.id),
  ]);

  return (
    <div className="page" style={{ maxWidth: 640 }}>
      <h1 className="display d-l">Mi cuenta</h1>
      {sp.aviso === "clave-cambiada" ? (
        <div role="status" className="alert">
          <Icon name="ok" width={26} height={26} />
          <div>Cambiaste tu contraseña.</div>
        </div>
      ) : null}

      <section id="entradas" className="stack" aria-labelledby="t-mis-entradas">
        <h2 id="t-mis-entradas" className="h-ui">Mis entradas</h2>
        {tickets.length === 0 ? (
          <p className="lead">No tenés entradas para próximas fechas. Cuando confirmemos un pago, vas a ver tus entradas y sus códigos QR acá.</p>
        ) : (
          <ul className="stack-lg" style={{ listStyle: "none", padding: 0, margin: 0 }}>
            {tickets.map((t) => (
              <li key={t.id}>
                <TicketCard title={t.eventTitle} when={eventLong(t.startsAt)} where={t.venue}
                  holder={profile?.full_name ?? "Titular"} index={t.seq} total={t.total} qrSrc={t.qr} voidReason={t.voidReason} />
              </li>
            ))}
          </ul>
        )}
      </section>

      <PhoneForm userId={user.id} phone={profile?.phone ?? null} />

      <LinkButton href="/cuenta/nueva-clave" variant="ghost" prefetch={false} block>Cambiar mi contraseña</LinkButton>
      <form action="/auth/logout" method="post">
        <button type="submit" className="btn btn--ghost btn--block">Cerrar sesión</button>
      </form>
    </div>
  );
}
