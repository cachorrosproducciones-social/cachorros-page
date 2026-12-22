"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { createClient } from "@/lib/supabase/browser";
import { Field } from "./field";
import { Icon } from "./icons";
import { Button } from "./ui";

/** Pide el enlace de recuperación. La respuesta es la misma exista o no la cuenta. */
export function RecoverForm() {
  const [error, setError] = useState<string | undefined>();
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const email = String(new FormData(e.currentTarget).get("email") ?? "").trim();
    if (!/^\S+@\S+\.\S+$/.test(email)) { setError("Revisá el correo: falta el @ o el dominio."); return; }
    setError(undefined); setBusy(true);
    await createClient().auth.resetPasswordForEmail(email, { redirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent("/cuenta/nueva-clave")}` });
    setBusy(false);
    setSent(true);
  }

  if (sent) return <div role="status" className="alert"><Icon name="ok" width={26} height={26} /><div><b>Listo.</b> Si ese correo tiene cuenta, te mandamos un enlace para elegir una contraseña nueva. Vence en poco tiempo.</div></div>;
  return (
    <form className="stack-lg" onSubmit={onSubmit} noValidate>
      <Field label="Correo electrónico" name="email" type="email" autoComplete="email" error={error} />
      <Button type="submit" block disabled={busy} aria-busy={busy}>{busy ? "Enviando…" : "Enviar enlace"}</Button>
    </form>
  );
}

/** Define la contraseña nueva (la sesión de recuperación ya está activa tras el enlace). */
export function NewPasswordForm({ onDone, onCancel }: { onDone?: () => void; onCancel?: () => void } = {}) {
  const router = useRouter();
  const [error, setError] = useState<string | undefined>();
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const password = String(f.get("password") ?? "");
    if (password.length < 8) { setError("Usá al menos 8 caracteres."); return; }
    if (password !== String(f.get("again") ?? "")) { setError("Las dos contraseñas no coinciden."); return; }
    setError(undefined); setBusy(true);
    const { error: err } = await createClient().auth.updateUser({ password });
    setBusy(false);
    if (err) { setError("No pudimos cambiar la contraseña. Probá con otra o pedí un enlace nuevo."); return; }
    if (onDone) { onDone(); return; } // dentro de «Mi cuenta» (ventana): no hace falta cambiar de página
    router.replace("/cuenta?aviso=clave-cambiada");
    router.refresh();
  }

  return (
    <form className="stack-lg" onSubmit={onSubmit} noValidate>
      <Field label="Contraseña nueva" name="password" type="password" autoComplete="new-password" hint="Mínimo 8 caracteres." />
      <Field label="Repetí la contraseña" name="again" type="password" autoComplete="new-password" error={error} />
      <Button type="submit" block disabled={busy} aria-busy={busy}>{busy ? "Guardando…" : "Guardar contraseña"}</Button>
      {onCancel ? <Button variant="ghost" block onClick={onCancel} disabled={busy}>Cancelar</Button> : null}
    </form>
  );
}
