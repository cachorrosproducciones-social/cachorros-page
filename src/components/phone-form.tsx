"use client";

import { useState, type FormEvent } from "react";
import { formatPhone, normalizePhone, PHONE_HINT } from "@/lib/phone";
import { createClient } from "@/lib/supabase/browser";
import { Field } from "./field";
import { Button } from "./ui";

/** Formulario del celular, pensado para vivir dentro de una ventana de «Mi cuenta». */
export function PhoneForm({ userId, phone, onDone, onCancel }: { userId: string; phone: string | null; onDone: (digits: string) => void; onCancel: () => void }) {
  const [value, setValue] = useState(phone ? formatPhone(phone) : "");
  const [error, setError] = useState<string | undefined>();
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const digits = normalizePhone(value);
    if (!digits) { setError("Revisá el número: falta el código de área o sobra algún dígito."); return; }
    setError(undefined);
    setBusy(true);
    const { error: failed } = await createClient().from("profiles").update({ phone: digits }).eq("id", userId); // RLS: solo el propio perfil
    setBusy(false);
    if (failed) { setError("No pudimos guardarlo. Probá de nuevo."); return; }
    onDone(digits);
  }

  return (
    <form className="stack" onSubmit={onSubmit} noValidate aria-label="Celular de contacto">
      <Field label="Celular / WhatsApp" type="tel" inputMode="tel" autoComplete="tel" value={value} onChange={(e) => setValue(e.target.value)}
        hint={`Te escribimos solo si hay algo que resolver de tu compra. ${PHONE_HINT}`} error={error} data-autofocus />
      <Button type="submit" block disabled={busy} aria-busy={busy}>{busy ? "Guardando…" : "Guardar número"}</Button>
      <Button variant="ghost" block onClick={onCancel} disabled={busy}>Cancelar</Button>
    </form>
  );
}
