import Link from "next/link";
import { DoorPicker } from "./door-picker";
import { Icon } from "./icons";
import { eventLabel } from "@/lib/format";
import type { DoorEvent } from "@/lib/door";

/**
 * Inicio de la puerta: elegir el evento y las dos únicas herramientas, escanear y ver la lista de entradas. Lo usan /puerta
 * (rol Puerta) y la sección «Puerta» del panel de administración. La estación con clave de un solo evento solo escanea.
 */
export function DoorHome({ base, events, picked, list = true, embedded = false }: {
  base: string;
  events: DoorEvent[];
  picked: { event: DoorEvent; entered: number; active: number } | null;
  list?: boolean;
  embedded?: boolean;
}) {
  const H = embedded ? "h2" : "h1";
  if (!picked) {
    return (
      <div className={embedded ? "door-station" : "page door-station"}>
        {embedded ? null : <h1 className="h-ui">Puerta</h1>}
        <div className="door-empty" role="status">
          <p><b>No hay eventos activos para escanear.</b></p>
          <p className="mute">Aparecen acá desde que se publican hasta 48 horas después de su hora de inicio{embedded ? "" : ", y solo los que tenés asignados"}.</p>
        </div>
      </div>
    );
  }
  const options = events.map((e) => ({ code: e.code, label: eventLabel(e.title, e.starts_at) }));
  const code = picked.event.code;
  const pending = Math.max(0, picked.active - picked.entered);
  return (
    <div className={embedded ? "door-station" : "page door-station"}>
      <DoorPicker base={base} options={options} current={code} />
      <H className="h-ui">Puerta · {picked.event.title}</H>
      <p className="door-count" role="status">
        <span><b className="num">{picked.entered}</b>ingresaron</span>
        <span><b className="num">{pending}</b>faltan</span>
        <span><b className="num">{picked.active}</b>entradas</span>
      </p>
      <div className="door-tiles">
        <Link prefetch={false} className="door-tile door-tile--main" href={`/puerta/escanear?evento=${code}`}>
          <Icon name="scan" width={44} height={44} />
          <span><b>Escanear entradas</b><small>Cámara a pantalla completa</small></span>
        </Link>
        {list ? (
          <Link prefetch={false} className="door-tile" href={`/puerta/lista?evento=${code}`}>
            <Icon name="users" width={44} height={44} />
            <span><b>Lista de entradas</b><small>Quién compró y quién ya ingresó</small></span>
          </Link>
        ) : null}
      </div>
    </div>
  );
}
