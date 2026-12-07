import type { Metadata } from "next";
import { NewPasswordForm } from "@/components/recover-forms";
import { requireUser } from "@/lib/auth";

export const metadata: Metadata = { title: "Contraseña nueva" };
export const dynamic = "force-dynamic";

export default async function NewPasswordPage() {
  await requireUser("/cuenta/nueva-clave");
  return (
    <div className="page" style={{ maxWidth: 560 }}>
      <h1 className="display d-m">Elegí tu contraseña nueva</h1>
      <NewPasswordForm />
    </div>
  );
}
