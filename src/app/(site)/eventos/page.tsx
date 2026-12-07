import type { Metadata } from "next";
import { EventRow } from "@/components/event-row";
import { listUpcoming } from "@/lib/catalog";

export const metadata: Metadata = { title: "Agenda" };
export const dynamic = "force-dynamic";

export default async function AgendaPage() {
  const upcoming = await listUpcoming();
  return (
    <div className="page">
      <h1 className="display d-l">Agenda</h1>
      {upcoming.length === 0 ? (
        <div className="empty">
          <h2 className="display d-s">Todavía no hay fechas</h2>
          <p className="mute">Estamos armando la próxima. Seguinos en Instagram para enterarte primero.</p>
        </div>
      ) : (
        <ul className="agenda-grid" style={{ listStyle: "none", padding: 0, margin: 0 }}>
          {upcoming.map((e) => <EventRow key={e.slug} event={e} />)}
        </ul>
      )}
    </div>
  );
}
