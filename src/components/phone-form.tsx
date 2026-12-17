"use client";

import { useState, type FormEvent } from "react";
import { formatPhone, normalizePhone, PHONE_HINT } from "@/lib/phone";
import { createClient } from "@/lib/supabase/browser";
import { Field } from "./field";
import { Button } from "./ui";

/** El celular en «Mi cuenta»: para las cuentas creadas antes de que se pidiera y para corregirlo. */
export function PhoneForm({ userId, phone }: { userId: string; phone: string | null }) {
  const [value, setValue] = useState(phone ? formatPhone(phone) : "");
  const [error, setError] = useState<string | undefined>();
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSaved(false);
    const digits = normalizePhone(value);
    if (!digits) { setError("Revisá el número: falta el código de área o sobra algún dígito."); return; }
    setError(undefined);
    setBusy(true);
    const { error: failed } = await createClient().from("profiles").update({ phone: digits }).eq("id", userId); // RLS: solo el propio perfil
    setBusy(false);
    if (failed) { setError("No pudimos guardarlo. Probá de nuevo."); return; }
    setValue(formatPhone(digits));
    setSaved(true);
  }

  return (
    <form className="stack" onSubmit={onSubmit} noValidate aria-label="Celular de contacto">
      <Field label="Celular / WhatsApp" type="tel" inputMode="tel" autoComplete="tel" value={value} onChange={(e) => { setValue(e.target.value); setSaved(false); }} hint={`Te escribimos solo si hay algo que resolver de tu compra. ${PHONE_HINT}`} error={error} />
      <Button type="submit" variant="ghost" disabled={busy}>{busy ? "Guardando…" : "Guardar número"}</Button>
      {saved ? <p role="status" className="small">Guardamos tu número.</p> : null}
    </form>
  );
}
