import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { LoginForm } from "@/components/login-form";
import { safeNext } from "@/lib/auth";
import { getUser } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Ingresar" };
export const dynamic = "force-dynamic";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; aviso?: string }> }) {
  const sp = await searchParams;
  const next = safeNext(sp.next);
  const { user } = await getUser();
  if (user) redirect(next);
  return (
    <div className="page" style={{ maxWidth: 560 }}>
      <h1 className="display d-l">Ingresá</h1>
      <p className="mute">Con tu cuenta ves tus pedidos y tus entradas.</p>
      <LoginForm next={next} aviso={sp.aviso} />
      <p className="small center">¿Primera vez? <Link className="link" href={`/registro?next=${encodeURIComponent(next)}`}>Creá tu cuenta</Link></p>
    </div>
  );
}
