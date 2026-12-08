"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";

export interface DoorOption { code: string; label: string }

/** Selector del evento que se está escaneando. Cambiarlo abre la puerta de ese evento (la dirección guarda la elección). */
export function DoorPicker({ base, options, current }: { base: string; options: DoorOption[]; current: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <div className="field door-pick">
      <label htmlFor="door-ev">Evento</label>
      <select id="door-ev" className="input" value={current} disabled={pending} aria-busy={pending}
        onChange={(e) => { const code = e.currentTarget.value; start(() => router.replace(`${base}?evento=${code}`)); }}>
        {options.map((o) => <option key={o.code} value={o.code}>{o.label}</option>)}
      </select>
    </div>
  );
}
