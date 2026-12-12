"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { Icon } from "./icons";

/** El menú del panel en el teléfono: botón hamburguesa y un cajón con las mismas opciones del panel lateral (llegan como hijos). */
export function StaffMenu({ pending, children }: { pending?: number; children: React.ReactNode }) {
  const path = usePathname();
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => { dialog.current?.close(); }, [path]);
  // Si la ventana pasa a escritorio con el menú abierto, se cierra: ahí manda el panel lateral.
  useEffect(() => {
    const wide = window.matchMedia("(min-width:900px)");
    const onChange = () => { if (wide.matches) dialog.current?.close(); };
    wide.addEventListener("change", onChange);
    return () => wide.removeEventListener("change", onChange);
  }, []);

  return (
    <>
      <button type="button" className="side__toggle" aria-haspopup="dialog" aria-controls="staff-menu" aria-expanded={open}
        onClick={() => { dialog.current?.showModal(); setOpen(true); }}>
        <Icon name="menu" />
        <span>Menú</span>{" "}
        {pending ? <><span className="side__badge">{pending}</span><span className="sr-only"> pedidos para revisar</span></> : <span className="sr-only">del panel</span>}
      </button>
      <dialog id="staff-menu" ref={dialog} className="smenu" aria-label="Menú del panel" onClose={() => setOpen(false)}
        onClick={(e) => {
          // Cierra al tocar fuera del cajón o al elegir una opción (también la de la pantalla actual).
          if (e.target === e.currentTarget || (e.target as Element).closest("a")) dialog.current?.close();
        }}>
        <div className="smenu__body">
          <div className="smenu__head">
            <span className="smenu__title" aria-hidden="true">Menú</span>
            <button type="button" className="iconbtn" aria-label="Cerrar menú" onClick={() => dialog.current?.close()}>
              <Icon name="close" />
            </button>
          </div>
          {children}
        </div>
      </dialog>
    </>
  );
}
