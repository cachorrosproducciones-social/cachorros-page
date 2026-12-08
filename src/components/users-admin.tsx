"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { setRoleAction } from "@/app/(staff)/admin/usuarios/actions";
import { formatArs } from "@/lib/format";
import { Icon } from "./icons";
import { Modal } from "./modal";
import { Button } from "./ui";

export interface UserRoleRow { id: number; role: "admin" | "payments" | "door"; event_id: string | null; event_title: string | null }
export interface UserRow {
  user_id: string; email: string; full_name: string | null; created_at: string; last_sign_in_at: string | null; email_confirmed: boolean;
  roles: UserRoleRow[]; orders_count: number; tickets_count: number; spent_cents: number;
}
export interface EventOption { id: string; title: string }

const ROLE_OPTIONS = [
  { value: "payments", label: "Pagos", help: "Concilia transferencias y atiende pedidos." },
  { value: "door", label: "Puerta", help: "Escanea entradas el día del evento." },
  { value: "admin", label: "Administración", help: "Todo, incluido el sitio y los usuarios." },
] as const;
const ROLE_LABEL = { admin: "Administración", payments: "Pagos", door: "Puerta" } as const;
/** Iniciales para la ficha de cada persona (máximo dos letras). */
const initials = (s: string) => s.replace(/@.*/, "").split(/[\s._-]+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join("") || "?";
const day = (iso: string | null) => (iso ? new Intl.DateTimeFormat("es-AR", { timeZone: "America/Argentina/Cordoba", day: "2-digit", month: "2-digit", year: "numeric" }).format(new Date(iso)) : "—");

/** Usuarios, sus compras y sus roles de personal. Dar o quitar un rol queda auditado; no podés quitarte tu propio rol de administración. */
export function UsersAdmin({ rows, events, me }: { rows: UserRow[]; events: EventOption[]; me: string }) {
  const router = useRouter();
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  const [open, setOpen] = useState<string | null>(null);
  const target = rows.find((u) => u.user_id === open) ?? null;
  const [error, setError] = useState<string | null>(null);
  const [role, setRole] = useState<"admin" | "payments" | "door">("payments");
  const [eventId, setEventId] = useState<string>("");

  function change(userId: string, r: "admin" | "payments" | "door", ev: string | null, grant: boolean) {
    setMsg(null);
    start(async () => {
      const res = await setRoleAction({ userId, role: r, eventId: ev, grant });
      if (res.ok) { setMsg({ ok: true, text: grant ? "Rol otorgado." : "Rol quitado." }); setOpen(null); router.refresh(); return; }
      // Dentro de la ventana el error se muestra junto al formulario; en la lista (quitar un rol), arriba de ella.
      if (grant) setError(res.error); else setMsg({ ok: false, text: res.error });
    });
  }

  return (
    <div>
      {msg ? <div className="pnl__pad" style={{ paddingTop: 0 }}><div role={msg.ok ? "status" : "alert"} className="alert"><Icon name={msg.ok ? "ok" : "warn"} width={26} height={26} /><div>{msg.text}</div></div></div> : null}
      {rows.length === 0 ? <p className="mute pnl__pad">No hay usuarios que coincidan.</p> : (
        <ul className="lrows" style={{ borderTop: "1px solid var(--line)" }}>
          {rows.map((u) => (
            <li key={u.user_id} className="urow">
              <span className={`urow__av${u.roles.length ? " urow__av--staff" : ""}`} aria-hidden="true">{initials(u.full_name ?? u.email)}</span>
              <div className="urow__top">
                <span className="urow__who">
                  <b>{u.full_name ?? "Sin nombre"}{u.user_id === me ? " (vos)" : ""}</b>
                  <small>{u.email}{u.email_confirmed ? "" : " · correo sin confirmar"}</small>
                  <small>Alta {day(u.created_at)} · último ingreso {day(u.last_sign_in_at)}</small>
                </span>
                <span className="urow__money">
                  <b className="num">{formatArs(u.spent_cents)}</b>
                  <small>{u.orders_count} pedidos · {u.tickets_count} entradas</small>
                </span>
              </div>
              <div className="urow__roles">
                {u.roles.length === 0 ? <small className="mute">Sin rol de personal</small> : u.roles.map((r) => (
                  <span key={r.id} className="status status--ok">
                    {ROLE_LABEL[r.role]}{r.event_title ? ` · ${r.event_title}` : r.role === "door" ? " · todos los eventos" : ""}
                    {!(r.role === "admin" && u.user_id === me) ? (
                      <button type="button" className="chip-x" disabled={pending} onClick={() => change(u.user_id, r.role, r.event_id, false)} aria-label={`Quitar rol ${ROLE_LABEL[r.role]}${r.event_title ? ` de ${r.event_title}` : ""} a ${u.full_name ?? u.email}`}>×</button>
                    ) : null}
                  </span>
                ))}
                {u.email_confirmed ? <Button small variant="ghost" icon="users" aria-haspopup="dialog" onClick={() => { setOpen(u.user_id); setRole("payments"); setEventId(""); setError(null); setMsg(null); }}>Dar un rol</Button> : null}
              </div>
            </li>
          ))}
        </ul>
      )}
      {target ? (
        <Modal
          size="sm"
          dismissOnBackdrop={false}
          title="Dar un rol"
          lead={<>{target.full_name ?? target.email}<br /><small className="mute">{target.email}</small></>}
          onClose={() => { if (!pending) setOpen(null); }}
          busy={pending}
          footer={(
            <>
              <Button type="submit" form="grant-form" disabled={pending}>{pending ? "Guardando…" : "Otorgar rol"}</Button>
              <Button variant="ghost" onClick={() => setOpen(null)} disabled={pending}>Cancelar</Button>
            </>
          )}
        >
          <form id="grant-form" className="stack" aria-label={`Dar un rol a ${target.full_name ?? target.email}`}
            onSubmit={(e) => { e.preventDefault(); setError(null); change(target.user_id, role, role === "door" && eventId ? eventId : null, true); }}>
            <fieldset className="radio" style={{ border: 0, padding: 0, margin: 0 }}>
              <legend className="label" style={{ padding: "0 0 .5rem" }}>Rol</legend>
              {ROLE_OPTIONS.map((o) => (
                <label key={o.value} className="radio--rich">
                  <input type="radio" name="grant-rol" checked={role === o.value} onChange={() => setRole(o.value)} />
                  <span><b>{o.label}</b><small>{o.help}</small></span>
                </label>
              ))}
            </fieldset>
            {role === "door" ? (
              <div className="field">
                <label htmlFor="grant-ev">Evento</label>
                <select id="grant-ev" className="input" value={eventId} onChange={(e) => setEventId(e.target.value)}>
                  <option value="">Todos los eventos</option>
                  {events.map((e) => <option key={e.id} value={e.id}>{e.title}</option>)}
                </select>
              </div>
            ) : null}
            {error ? <div role="alert" className="alert"><Icon name="warn" width={26} height={26} /><div>{error}</div></div> : null}
          </form>
        </Modal>
      ) : null}
    </div>
  );
}
