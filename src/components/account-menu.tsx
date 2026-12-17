"use client";

import { useEffect, useRef, useState } from "react";
import { Icon } from "./icons";
import { Modal } from "./modal";
import { PhoneForm } from "./phone-form";
import { NewPasswordForm } from "./recover-forms";

type Dialog = "phone" | "password" | null;

/**
 * «Opciones» de Mi cuenta: un menú desplegable con el correo y las acciones. Cambiar el celular o la
 * contraseña abre una ventana chica con el formulario; recién ahí aparece lo que hay que modificar.
 */
export function AccountMenu({ userId, email, phone }: { userId: string; email: string; phone: string | null }) {
  const [open, setOpen] = useState(false);
  const [dialog, setDialog] = useState<Dialog>(null);
  const [current, setCurrent] = useState(phone);
  const [notice, setNotice] = useState<string | null>(null);
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const away = (e: MouseEvent) => { if (!root.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", away);
    document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("mousedown", away); document.removeEventListener("keydown", esc); };
  }, [open]);

  function pick(next: Dialog) { setOpen(false); setNotice(null); setDialog(next); }

  return (
    <>
      <div className="acct-menu" ref={root}>
        <button type="button" className="btn btn--ghost btn--sm" aria-expanded={open} aria-controls="acct-panel" onClick={() => setOpen((v) => !v)}>
          <Icon name="user" width={18} height={18} /><span className="acct-menu__txt">Opciones</span>
        </button>
        {open ? (
          <div id="acct-panel" className="acct-menu__panel">
            <div className="acct-menu__who">
              <span>Tu cuenta</span>
              <strong>{email}</strong>
            </div>
            <button type="button" className="acct-menu__item" onClick={() => pick("phone")}>
              <Icon name="chat" width={20} height={20} />{current ? "Cambiar celular" : "Agregar celular"}
            </button>
            <button type="button" className="acct-menu__item" onClick={() => pick("password")}>
              <Icon name="edit" width={20} height={20} />Cambiar contraseña
            </button>
            <form action="/auth/logout" method="post">
              <button type="submit" className="acct-menu__item acct-menu__item--out"><Icon name="out" width={20} height={20} />Cerrar sesión</button>
            </form>
          </div>
        ) : null}
      </div>

      {notice ? <div role="status" className="alert alert--soft acct-notice"><Icon name="ok" width={24} height={24} /><div>{notice}</div></div> : null}
      {!current && !notice ? (
        <div className="alert alert--soft acct-notice">
          <Icon name="info" width={24} height={24} />
          <div>Todavía no cargaste tu celular. <button type="button" className="acct-link" onClick={() => pick("phone")}>Agregalo</button> para que podamos avisarte si algo de tu compra necesita resolverse.</div>
        </div>
      ) : null}

      {dialog === "phone" ? (
        <Modal size="sm" title={current ? "Cambiar celular" : "Agregar celular"} onClose={() => setDialog(null)} dismissOnBackdrop={false}>
          <PhoneForm userId={userId} phone={current} onCancel={() => setDialog(null)}
            onDone={(digits) => { setCurrent(digits); setDialog(null); setNotice("Guardamos tu número."); }} />
        </Modal>
      ) : null}
      {dialog === "password" ? (
        <Modal size="sm" title="Cambiar contraseña" onClose={() => setDialog(null)} dismissOnBackdrop={false}>
          <NewPasswordForm onCancel={() => setDialog(null)} onDone={() => { setDialog(null); setNotice("Cambiaste tu contraseña."); }} />
        </Modal>
      ) : null}
    </>
  );
}
