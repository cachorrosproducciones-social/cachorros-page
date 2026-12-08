import type React from "react";
import { DoorPicker } from "./door-picker";
import { DoorScanner } from "./door-scanner";
import { eventLabel } from "@/lib/format";
import type { DoorEvent } from "@/lib/door";

function Wrap({ embedded, children }: { embedded: boolean; children: React.ReactNode }) {
  return <div className={embedded ? "door-station" : "page door-station"}>{children}</div>;
}

/**
 * Puesto de la puerta: elegir el evento (solo los activos por fecha) y escanear. Lo usan la pantalla propia del rol «Puerta»
 * (/puerta) y la sección «Puerta» del panel de administración (/admin/puerta).
 */
export function DoorStation({ base, events, picked, embedded = false }: {
  base: string;
  events: DoorEvent[];
  picked: { event: DoorEvent; entered: number; active: number } | null;
  embedded?: boolean;
}) {
  if (!picked) {
    return (
      <Wrap embedded={embedded}>
        {embedded ? null : <h1 className="h-ui">Puerta</h1>}
        <div className="door-empty" role="status">
          <p><b>No hay eventos activos para escanear.</b></p>
          <p className="mute">Aparecen acá desde que se publican hasta 12 horas después de su hora de inicio{embedded ? "" : ", y solo los que tenés asignados"}.</p>
        </div>
      </Wrap>
    );
  }
  const options = events.map((e) => ({ code: e.code, label: eventLabel(e.title, e.starts_at) }));
  return (
    <Wrap embedded={embedded}>
      <DoorPicker base={base} options={options} current={picked.event.code} />
      <DoorScanner key={picked.event.id} eventId={picked.event.id} eventTitle={picked.event.title} initialEntered={picked.entered} initialActive={picked.active} embedded={embedded} />
    </Wrap>
  );
}
