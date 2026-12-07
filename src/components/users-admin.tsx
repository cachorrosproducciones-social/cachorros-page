"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { setRoleAction } from "@/app/(staff)/admin/usuarios/actions";
import { formatArs } from "@/lib/format";
import { Icon } from "./icons";
import { Button } from "./ui";

export interface UserRoleRow { id: number; role: "admin" | "payments" | "door"; event_id: string | null; event_title: string | null }
export interface UserRow {
  user_id: string; email: string; full_name: string | null; created_at: string; last_sign_in_at: string | null; email_confirmed: boolean;
  roles: UserRoleRow[]; orders_count: number; tickets_count: number; spent_cents: number;
}
export interface EventOption { id: string; title: string }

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
  const [role, setRole] = useState<"admin" | "payments" | "door">("payments");
  const [eventId, setEventId] = useState<string>("");

  function change(userId: string, r: "admin" | "payments" | "door", ev: string | null, grant: boolean) {
    setMsg(null);
    start(async () => {
      const res = await setRoleAction({ userId, role: r, eventId: ev, grant });
      setMsg(res.ok ? { ok: true, text: grant ? "Rol otorgado." : "Rol quitado." } : { ok: false, text: res.error });
      if (res.ok) { setOpen(null); router.refresh(); }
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
                {u.email_confirmed ? <Button small variant="ghost" onClick={() => { setOpen(open === u.user_id ? null : u.user_id); setMsg(null); }} aria-expanded={open === u.user_id}>Dar un rol</Button> : null}
              </div>
              {open === u.user_id ? (
                <div className="urow__grant card stack" role="group" aria-label={`Dar un rol a ${u.full_name ?? u.email}`}>
                  <div className="field">
                    <label htmlFor={`rol-${u.user_id}`}>Rol</label>
                    <select id={`rol-${u.user_id}`} className="input" value={role} onChange={(e) => setRole(e.target.value as typeof role)}>
                      <option value="payments">Pagos: concilia transferencias y atiende pedidos</option>
                      <option value="door">Puerta: escanea entradas</option>
                      <option value="admin">Administración: todo, incluido el sitio y los usuarios</option>
                    </select>
                  </div>
                  {role === "door" ? (
                    <div className="field">
                      <label htmlFor={`ev-${u.user_id}`}>Evento</label>
                      <select id={`ev-${u.user_id}`} className="input" value={eventId} onChange={(e) => setEventId(e.target.value)}>
                        <option value="">Todos los eventos</option>
                        {events.map((e) => <option key={e.id} value={e.id}>{e.title}</option>)}
                      </select>
                    </div>
                  ) : null}
                  <div className="tools">
                    <Button disabled={pending} onClick={() => change(u.user_id, role, role === "door" && eventId ? eventId : null, true)}>{pending ? "Guardando…" : "Otorgar rol"}</Button>
                    <Button variant="ghost" onClick={() => setOpen(null)}>Cancelar</Button>
                  </div>
                </div>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
