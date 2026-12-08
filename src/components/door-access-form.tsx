"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";
import { configureDoorAction } from "@/app/(staff)/admin/puerta/actions";
import type { DoorEvent } from "@/lib/door";
import { eventLabel } from "@/lib/format";
import { Field } from "./field";
import { Button } from "./ui";

export function DoorAccessForm({ events, eventId }: { events: DoorEvent[]; eventId: string | null }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [message, setMessage] = useState<{ text: string; error?: boolean } | null>(null);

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
      if (!result.ok) { setMessage({ text: result.error, error: true }); return; }
      form.reset();
      setMessage({ text: disable ? "Acceso de Puerta desactivado." : "Acceso de Puerta habilitado." });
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
      {message ? <p role={message.error ? "alert" : "status"}>{message.text}</p> : null}
      <div className="tools">
        {events.length ? <Button type="submit" disabled={pending}>Guardar acceso</Button> : null}
        {eventId ? <Button type="submit" value="disable" formNoValidate variant="ghost" disabled={pending}>Desactivar acceso</Button> : null}
      </div>
    </form>
  );
}
