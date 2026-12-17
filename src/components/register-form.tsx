"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { normalizePhone, PHONE_HINT } from "@/lib/phone";
import { createClient } from "@/lib/supabase/browser";
import { Check, Field } from "./field";
import { Icon } from "./icons";
import { Button } from "./ui";

type Errors = Partial<Record<"name" | "email" | "password" | "phone" | "form", string>>;

/**
 * Registro (REQ-02). Las casillas empiezan vacías. Las versiones aceptadas viajan en el alta y las valida
 * el servidor (disparador en Postgres): perfil y aceptación se crean juntos con fecha del servidor.
 */
export function RegisterForm({ versions, next }: { versions: { privacy: string; terms: string }; next: string }) {
  const [errors, setErrors] = useState<Errors>({});
  const [privacy, setPrivacy] = useState(false);
  const [terms, setTerms] = useState(false);
  const [busy, setBusy] = useState(false);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const ready = privacy && terms;

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!ready || busy) return;
    const f = new FormData(e.currentTarget);
    const name = String(f.get("name") ?? "").trim();
    const email = String(f.get("email") ?? "").trim();
    const password = String(f.get("password") ?? "");
    const phone = normalizePhone(String(f.get("phone") ?? ""));
    const next_: Errors = {};
    if (name.length < 2) next_.name = "Escribí tu nombre y apellido.";
    if (!/^\S+@\S+\.\S+$/.test(email)) next_.email = "Revisá el correo: falta el @ o el dominio.";
    if (password.length < 8) next_.password = "Usá al menos 8 caracteres.";
    if (!phone) next_.phone = "Revisá el número: falta el código de área o sobra algún dígito.";
    setErrors(next_);
    if (Object.keys(next_).length) return;

    setBusy(true);
    const { error } = await createClient().auth.signUp({
      email,
      password,
      options: {
        data: { full_name: name, phone, accepted_privacy_version: versions.privacy, accepted_terms_version: versions.terms },
        emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}`,
      },
    });
    setBusy(false);
    // Un correo ya registrado se responde igual que un alta nueva: no se revela qué correos tienen cuenta.
    if (error && error.code !== "user_already_exists") {
      setErrors({
        form: /weak|password/i.test(error.message)
          ? "Esa contraseña es muy fácil de adivinar. Probá con otra más larga."
          : /rate|limit/i.test(error.message)
            ? "Hiciste muchos intentos seguidos. Esperá unos minutos y probá de nuevo."
            : "No pudimos crear la cuenta. Recargá la página (los textos legales pueden haberse actualizado) e intentá de nuevo.",
      });
      return;
    }
    // Respuesta idéntica exista o no la cuenta: no revela qué correos están registrados.
    setSentTo(email);
  }

  if (sentTo) {
    return (
      <div className="stack-lg" role="status">
        <div className="alert"><Icon name="ok" width={26} height={26} /><div><b>Casi listo.</b> Si ese correo todavía no tiene cuenta, te mandamos un mensaje a <b>{sentTo}</b> para confirmarlo. Cuando lo confirmes, vas a poder comprar. Si ya tenías cuenta, <Link href="/ingresar">ingresá</Link> o <Link href="/recuperar">recuperá tu contraseña</Link>.</div></div>
      </div>
    );
  }

  return (
    <form className="stack-lg" onSubmit={onSubmit} noValidate aria-labelledby="titulo-registro">
      <Field label="Nombre y apellido" name="name" autoComplete="name" error={errors.name} />
      <Field label="Correo electrónico" name="email" type="email" autoComplete="email" error={errors.email} />
      <Field label="Contraseña" name="password" type="password" autoComplete="new-password" hint="Mínimo 8 caracteres." error={errors.password} />
      <Field label="Celular / WhatsApp" name="phone" type="tel" inputMode="tel" autoComplete="tel" hint={PHONE_HINT} error={errors.phone} />
      <fieldset style={{ border: 0, padding: 0, margin: 0, display: "grid", gap: ".9rem" }}>
        <legend className="label" style={{ padding: "0 0 .6rem" }}>Para continuar, aceptá:</legend>
        <Check checked={privacy} onChange={(e) => setPrivacy(e.target.checked)}>Leí la <Link href="/privacidad">Política de privacidad</Link> y acepto el tratamiento de mis datos.</Check>
        <Check checked={terms} onChange={(e) => setTerms(e.target.checked)}>Acepto las <Link href="/condiciones">Condiciones de compra</Link>.</Check>
      </fieldset>
      <p className="small mute">Las casillas empiezan vacías. Guardamos la versión y la fecha en que las aceptás.</p>
      {errors.form ? <div role="alert" className="alert"><Icon name="warn" width={26} height={26} /><div>{errors.form}</div></div> : null}
      <Button type="submit" block aria-disabled={!ready || busy} onClick={(e) => { if (!ready || busy) e.preventDefault(); }}>{busy ? "Creando cuenta…" : "Crear cuenta"}</Button>
      {!ready ? <p className="small mute">Marcá las dos casillas para habilitar el botón.</p> : null}
      <p className="small center">¿Ya tenés cuenta? <Link className="link" href={`/ingresar?next=${encodeURIComponent(next)}`}>Ingresá</Link></p>
    </form>
  );
}
