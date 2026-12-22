import type { Metadata } from "next";
import { AccountMenu } from "@/components/account-menu";
import { Icon } from "@/components/icons";
import { TicketCard } from "@/components/ticket-card";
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
    <div className="page" style={{ maxWidth: 880 }}>
      <div className="acct-top">
        <h1 className="display d-l">Mi cuenta</h1>
        <AccountMenu userId={user.id} email={user.email ?? ""} phone={profile?.phone ?? null} />
      </div>
      {sp.aviso === "clave-cambiada" ? (
        <div role="status" className="alert">
          <Icon name="ok" width={26} height={26} />
          <div>Cambiaste tu contraseña.</div>
        </div>
      ) : null}

      <section id="entradas" className="stack acct-tickets" aria-labelledby="t-mis-entradas">
        <h2 id="t-mis-entradas" className="h-ui">Mis entradas</h2>
        {tickets.length === 0 ? (
          <div className="acct-empty">
            <Icon name="tix" width={44} height={44} />
            <p className="lead">No tenés entradas para próximas fechas. Cuando confirmemos un pago, vas a ver tus entradas y sus códigos QR acá.</p>
          </div>
        ) : (
          <ul className="stack-lg" style={{ listStyle: "none", padding: 0, margin: 0 }}>
            {tickets.map((t) => (
              <li key={t.id}>
                <TicketCard title={t.eventTitle} when={eventLong(t.startsAt)} where={t.venue}
                  holder={profile?.full_name ?? "Titular"} index={t.seq} total={t.total} qrSrc={t.qr} voidReason={t.voidReason} enteredAt={t.enteredAt} />
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
