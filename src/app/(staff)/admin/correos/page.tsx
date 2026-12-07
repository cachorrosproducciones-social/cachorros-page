import type { Metadata } from "next";
import { StaffPage } from "@/components/staff-page";
import { Status } from "@/components/ui";
import { requireStaff } from "@/lib/auth";

export const metadata: Metadata = { title: "Producción · Correos" };
export const dynamic = "force-dynamic";

const hora = (iso: string) => new Intl.DateTimeFormat("es-AR", { timeZone: "America/Argentina/Cordoba", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date(iso));

/** Bandeja de avisos (solo administración): permite ver qué se envió, qué falló y cuántos intentos hubo. */
export default async function MailPage() {
  const { supabase } = await requireStaff("/admin/correos", ["admin"]);
  const { data, error } = await supabase.from("email_outbox").select("id, template, status, attempts, last_error, created_at, sent_at").order("created_at", { ascending: false }).limit(100);
  if (error) throw new Error(`No se pudo leer la bandeja: ${error.message}`);
  const failed = (data ?? []).filter((m) => m.status === "fallido").length;
  return (
    <StaffPage current="correos" isAdmin title="Correos" lead={<>Avisos de compra y revisión. Se encolan junto con la decisión y se reintentan solos (hasta 5 veces). No se muestran direcciones ni contenido.</>} width="normal">
        {failed ? <div role="alert" className="alert">Hay {failed} aviso(s) que fallaron todos los intentos: revisá el proveedor de correo.</div> : null}
        {(data ?? []).length === 0 ? <p className="mute">Todavía no se envió ningún aviso.</p> : (
          <ul style={{ listStyle: "none", padding: 0, margin: 0 }}>
            {(data ?? []).map((m) => (
              <li key={m.id} style={{ borderTop: "1px solid var(--line)", padding: ".8rem 0", display: "grid", gridTemplateColumns: "1fr auto", gap: ".2rem 1rem" }}>
                <span><b>{m.template.replace(/_/g, " ")}</b><br /><small className="mute">{hora(m.created_at)} h · {m.attempts} intento(s){m.last_error ? ` · ${m.last_error}` : ""}</small></span>
                {m.status === "enviado" ? <Status kind="ok">Enviado</Status> : m.status === "fallido" ? <Status kind="no">Falló</Status> : <Status kind="wait">{m.status === "enviando" ? "Enviando" : "Pendiente"}</Status>}
              </li>
            ))}
          </ul>
        )}
    </StaffPage>
  );
}
