import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { RegisterForm } from "@/components/register-form";
import { safeNext } from "@/lib/auth";
import { currentLegalVersions } from "@/lib/legal";
import { getUser } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Creá tu cuenta" };
export const dynamic = "force-dynamic";

export default async function RegisterPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const next = safeNext((await searchParams).next);
  const { user } = await getUser();
  if (user) redirect(next);
  const versions = await currentLegalVersions();
  return (
    <div className="page" style={{ maxWidth: 560 }}>
      <h1 id="titulo-registro" className="display d-l">Creá tu cuenta</h1>
      <p className="mute">La necesitás para comprar y para encontrar tu QR después. Te toma un minuto.</p>
      <RegisterForm versions={versions} next={next} />
    </div>
  );
}
