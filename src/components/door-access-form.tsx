"use client";

import { useRouter } from "next/navigation";
import { useTransition, type FormEvent } from "react";
import { configureDoorAction } from "@/app/(staff)/admin/puerta/actions";
import type { DoorEvent } from "@/lib/door";
import { eventLabel } from "@/lib/format";
import { Field } from "./field";
import { useToast } from "./toast";
import { Button } from "./ui";

export function DoorAccessForm({ events, eventId }: { events: DoorEvent[]; eventId: string | null }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const toast = useToast();

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = new FormData(form);
    const operation = (event.nativeEvent as SubmitEvent).submitter?.getAttribute("value");
    const disable = operation === "disable";
    start(async () => {
      const result = await configureDoorAction(disable ? { operation } : {
        operation: "configure",
        eventId: fields.get("eventId"),
        password: fields.get("password"),
      });
      if (!result.ok) { toast.error(result.error, { title: "No se pudo cambiar el acceso de Puerta" }); return; }
      form.reset();
      if (disable) toast.info("Las sesiones abiertas de Puerta se cerraron.", { title: "Acceso de Puerta desactivado" });
      else toast.success("La cuenta «puerta» ya puede validar QR de ese evento.", { title: "Acceso de Puerta habilitado" });
      router.refresh();
    });
  }

  return (
    <form className="stack" onSubmit={submit}>
      <p className="small">Usuario fijo <b>puerta</b>. La cuenta solo puede validar QR del evento asignado. Cambiar la configuración cierra las sesiones abiertas.</p>
      {events.length ? (
        <>
          <div className="field">
            <label htmlFor="door-access-event">Fecha habilitada</label>
            <select key={eventId ?? ""} id="door-access-event" name="eventId" className="input" defaultValue={eventId ?? ""} required>
              <option value="" disabled>Elegí un evento</option>
              {events.map((event) => <option key={event.id} value={event.id}>{eventLabel(event.title, event.starts_at)}</option>)}
            </select>
          </div>
          <Field label="Nueva clave de Puerta" name="password" type="password" autoComplete="new-password" minLength={12} maxLength={128} required />
        </>
      ) : <p className="small mute">Publicá un evento para habilitar el usuario de Puerta.</p>}
      <div className="tools">
        {events.length ? <Button type="submit" disabled={pending} aria-busy={pending}>{pending ? "Guardando…" : "Guardar acceso"}</Button> : null}
        {eventId ? <Button type="submit" value="disable" formNoValidate variant="ghost" disabled={pending}>Desactivar acceso</Button> : null}
      </div>
    </form>
  );
}
