"use client";

import { useRouter } from "next/navigation";
import { loginDoorAction } from "@/app/(staff)/puerta/actions";
import { useState, type FormEvent } from "react";
import { createClient } from "@/lib/supabase/browser";
import { Field } from "./field";
import { Icon } from "./icons";
import { Button } from "./ui";

/**
 * Ingreso del personal (administración, pagos y puerta). Es una puerta aparte de la de los compradores:
 * solo deja pasar a cuentas con un rol de personal; con cualquier otra cuenta (por ejemplo, la de un comprador)
 * cierra la sesión que acaba de abrir y responde igual que con una clave incorrecta, sin decir qué falló.
 * La autorización real la hace el servidor en cada pantalla del panel (requireStaff) y la base en cada función.
 */
export function StaffLoginForm({ next, cta = "Ingresar al panel", door = false }: { next: string; cta?: string; door?: boolean }) {
  const router = useRouter();
  const [error, setError] = useState<string | undefined>();
  const [busy, setBusy] = useState(false);
  const [show, setShow] = useState(false);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const f = new FormData(e.currentTarget);
    const email = String(f.get("email") ?? "").trim();
    const password = String(f.get("password") ?? "");
    setError(undefined);
    if (door && email.toLowerCase() === "puerta" && password) {
      setBusy(true);
      try {
        const result = await loginDoorAction(password);
        if (result.ok) {
          router.replace(next);
          router.refresh();
          return;
        }
        setError(result.error);
      } catch {
        setError("No se pudo iniciar sesión. Probá de nuevo.");
      }
      setBusy(false);
      return;
    }
    if (!/^\S+@\S+\.\S+$/.test(email) || !password) {
      setError(door ? "Ingresá el usuario puerta o el correo del personal y tu contraseña." : "Revisá el correo y la contraseña.");
      return;
    }

    setBusy(true);
    const supabase = createClient("staff"); // la sesión del panel, aparte de la del sitio
    const { error: signInError } = await supabase.auth.signInWithPassword({ email, password });
    if (signInError) {
      setBusy(false);
      setError(/rate|limit/i.test(signInError.message) ? "Hiciste muchos intentos seguidos. Esperá unos minutos y probá de nuevo." : "Los datos no coinciden con una cuenta del personal.");
      return;
    }
    const { data: roles } = await supabase.from("staff_roles").select("role"); // RLS: solo ve los suyos
    if (!roles?.length) {
      await supabase.auth.signOut({ scope: "local" }); // una cuenta de comprador no queda con sesión abierta por esta puerta (ni se cierra la suya del sitio)
      setBusy(false);
      setError("Los datos no coinciden con una cuenta del personal.");
      return;
    }
    router.replace(next);
    router.refresh();
  }

  return (
    <form className="stack-lg" onSubmit={onSubmit} noValidate>
      {error ? <div role="alert" className="alert"><Icon name="warn" width={26} height={26} /><div>{error}</div></div> : null}
      <Field label={door ? "Usuario o correo electrónico" : "Correo electrónico"} name="email" type={door ? "text" : "email"} autoComplete="username" autoCapitalize="none" />
      <div className="field pw">
        <label htmlFor="staff-pw">Contraseña</label>
        <input id="staff-pw" name="password" type={show ? "text" : "password"} className="input" autoComplete="current-password" />
        <button type="button" className="pw__toggle" onClick={() => setShow((v) => !v)} aria-pressed={show} aria-label={show ? "Ocultar la clave" : "Mostrar la clave"} aria-controls="staff-pw">
          <Icon name={show ? "eyeoff" : "eye"} width={22} height={22} />
        </button>
      </div>
      <Button type="submit" block disabled={busy} aria-busy={busy}>{busy ? "Ingresando…" : cta}</Button>
    </form>
  );
}
