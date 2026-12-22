"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { createClient } from "@/lib/supabase/browser";
import { Field } from "./field";
import { Icon } from "./icons";
import { Button } from "./ui";

export function LoginForm({ next, aviso }: { next: string; aviso?: string | undefined }) {
  const router = useRouter();
  const [emailError, setEmailError] = useState<string | undefined>();
  const [formError, setFormError] = useState<string | undefined>();
  const [unverified, setUnverified] = useState<string | null>(null);
  const [resent, setResent] = useState(false);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const f = new FormData(e.currentTarget);
    const email = String(f.get("email") ?? "").trim();
    const password = String(f.get("password") ?? "");
    setFormError(undefined); setUnverified(null); setResent(false);
    if (!/^\S+@\S+\.\S+$/.test(email)) { setEmailError("Revisá el correo: falta el @ o el dominio."); return; }
    setEmailError(undefined);

    setBusy(true);
    const { error } = await createClient().auth.signInWithPassword({ email, password });
    setBusy(false);
    if (error) {
      if (/not confirmed/i.test(error.message)) { setUnverified(email); return; }
      setFormError(/rate|limit/i.test(error.message) ? "Hiciste muchos intentos seguidos. Esperá unos minutos y probá de nuevo." : "El correo o la contraseña no coinciden.");
      return;
    }
    // Las cuentas del personal tienen su propia puerta (/admin/ingresar): por acá no abren sesión.
    const supabase = createClient();
    const { data: roles } = await supabase.from("staff_roles").select("role");
    if (roles?.length) {
      await supabase.auth.signOut({ scope: "local" }); // solo la sesión recién abierta acá; no toca la del panel
      setFormError("Esta cuenta es del personal y no ingresa por acá.");
      return;
    }
    router.replace(next);
    router.refresh();
  }

  async function resend() {
    if (!unverified) return;
    await createClient().auth.resend({ type: "signup", email: unverified, options: { emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}` } });
    setResent(true);
  }

  return (
    <form className="stack-lg" onSubmit={onSubmit} noValidate>
      {aviso === "sin-verificar" ? <div role="status" className="alert"><Icon name="warn" width={26} height={26} /><div>Necesitás confirmar tu correo para comprar. Revisá tu bandeja.</div></div> : null}
      {aviso === "enlace-invalido" ? <div role="alert" className="alert"><Icon name="warn" width={26} height={26} /><div>Ese enlace venció o ya se usó. Ingresá o pedí uno nuevo.</div></div> : null}
      <Field label="Correo electrónico" name="email" type="email" autoComplete="email" error={emailError} />
      <Field label="Contraseña" name="password" type="password" autoComplete="current-password" error={formError} />
      {unverified ? (
        <div role="alert" className="alert"><Icon name="warn" width={26} height={26} /><div>Todavía no confirmaste tu correo. {resent ? <b>Te mandamos otro mensaje.</b> : <button type="button" className="link" style={{ background: "none", border: 0, padding: 0, textDecoration: "underline" }} onClick={resend}>Reenviar el mensaje de confirmación</button>}</div></div>
      ) : null}
      <Button type="submit" block disabled={busy} aria-busy={busy}>{busy ? "Ingresando…" : "Ingresar"}</Button>
      <p className="small center"><Link className="link" href="/recuperar">Olvidé mi contraseña</Link></p>
    </form>
  );
}
