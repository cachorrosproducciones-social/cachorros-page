import type { Metadata } from "next";
import { RecoverForm } from "@/components/recover-forms";

export const metadata: Metadata = { title: "Recuperar contraseña" };

export default function RecoverPage() {
  return (
    <div className="page" style={{ maxWidth: 560 }}>
      <h1 className="display d-m">Recuperá tu contraseña</h1>
      <p className="mute">Escribí el correo de tu cuenta y te mandamos un enlace para elegir una nueva.</p>
      <RecoverForm />
    </div>
  );
}
