import type { Metadata } from "next";
import { TicketCard } from "@/components/ticket-card";
import { LinkButton } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { eventLong } from "@/lib/format";
import { listMyTickets } from "@/lib/tickets";

export const metadata: Metadata = { title: "Mis entradas" };
export const dynamic = "force-dynamic";

export default async function MyTicketsPage() {
  const { supabase } = await requireUser("/cuenta/entradas");
  const [{ data: profile }, tickets] = await Promise.all([supabase.from("profiles").select("full_name").maybeSingle(), listMyTickets(supabase)]);
  return (
    <div className="page" style={{ maxWidth: 640 }}>
      <h1 className="display d-l">Mis entradas</h1>
      {tickets.length === 0 ? (
        <>
          <p className="lead">Todavía no tenés entradas. Cuando confirmemos tu pago, las vas a ver acá con su QR.</p>
          <LinkButton href="/eventos" icon="arrow">Ver la agenda</LinkButton>
        </>
      ) : (
        <>
          <ul className="stack-lg" style={{ listStyle: "none", padding: 0, margin: 0 }}>
            {tickets.map((t) => (
              <li key={t.id}>
                <TicketCard title={t.eventTitle} when={eventLong(t.startsAt)} where={t.venue} holder={profile?.full_name ?? "Titular"} index={t.seq} total={t.total} qrSrc={t.qr} voidReason={t.voidReason} />
              </li>
            ))}
          </ul>
          <p className="small mute">Abrí tus entradas antes de llegar al salón: una vez cargada la página, el QR se ve aunque pierdas señal. Subí el brillo de la pantalla. Cada entrada se escanea una sola vez.</p>
        </>
      )}
      <LinkButton href="/cuenta" variant="ghost" block>Volver a mi cuenta</LinkButton>
    </div>
  );
}
