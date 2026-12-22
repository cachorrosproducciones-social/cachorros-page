import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { SubmitButton } from "@/components/submit-button";
import { requireUser, safeNext } from "@/lib/auth";

export const metadata: Metadata = { title: "Aceptar condiciones" };
export const dynamic = "force-dynamic";

async function accept(formData: FormData) {
  "use server";
  const next = safeNext(String(formData.get("next") ?? ""));
  const { supabase } = await requireUser(next);
  // Idempotente y reintentable: la fecha y la versión las fija la base de datos.
  const { error } = await supabase.rpc("accept_current_legal");
  if (error) redirect(`/cuenta/aceptar?next=${encodeURIComponent(next)}&error=1`);
  redirect(next);
}

export default async function AcceptPage({ searchParams }: { searchParams: Promise<{ next?: string; error?: string }> }) {
  const sp = await searchParams;
  const next = safeNext(sp.next);
  const { supabase } = await requireUser(`/cuenta/aceptar?next=${encodeURIComponent(next)}`);
  const { data: ok } = await supabase.rpc("has_current_acceptance");
  if (ok) redirect(next);
  return (
    <div className="page" style={{ maxWidth: 560 }}>
      <h1 className="display d-m">Antes de comprar</h1>
      <p className="mute">Para comprar necesitamos que aceptes la versión vigente de los textos legales.</p>
      {sp.error ? <div role="alert" className="alert">No pudimos registrar tu aceptación. Probá de nuevo.</div> : null}
      <form action={accept} className="stack-lg">
        <input type="hidden" name="next" value={next} />
        <p>Al continuar aceptás la <Link href="/privacidad">Política de privacidad</Link> y las <Link href="/condiciones">Condiciones de compra</Link>. Guardamos la versión y la fecha.</p>
        <SubmitButton block pendingLabel="Registrando…">Acepto y continúo</SubmitButton>
      </form>
    </div>
  );
}
