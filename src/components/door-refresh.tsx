"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { Icon } from "./icons";

/** Vuelve a pedir la lista al servidor (los ingresos se van sumando mientras la gente entra). Solo icono: gira mientras carga. */
export function DoorRefresh() {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <button type="button" className={`door-iconbtn${pending ? " door-iconbtn--busy" : ""}`} disabled={pending} aria-busy={pending} aria-label={pending ? "Actualizando la lista…" : "Actualizar la lista"} onClick={() => start(() => router.refresh())}>
      <Icon name="refresh" width={22} height={22} />
    </button>
  );
}
