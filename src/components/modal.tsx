"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";
import { Icon } from "./icons";
import { Button } from "./ui";

/**
 * Último botón o enlace tocado. Safari no da el foco a un botón al hacer clic, así que `document.activeElement` no sirve para saber
 * qué control abrió la ventana: este registro (captura del clic, que ocurre antes de que se monte la ventana) cubre ese caso.
 */
let lastTrigger: Element | null = null;
let tracking = false;
function trackTrigger() {
  if (tracking || typeof document === "undefined") return;
  tracking = true;
  document.addEventListener("click", (e) => { lastTrigger = e.target instanceof Element ? e.target.closest("button, a, summary") : null; }, true);
}
trackTrigger(); // al cargar el módulo: el clic que abre la primera ventana ya tiene que quedar registrado

/**
 * Ventana emergente del panel, sobre <dialog> nativo (el mismo recurso que el menú del sitio): atrapa el foco, cierra con Esc,
 * el resto de la página queda inerte y el foco vuelve al control que la abrió. Se monta solo mientras está abierta, así cada
 * apertura arranca con el formulario limpio. En pantallas chicas se muestra como hoja a pantalla completa.
 *
 * Pensada para detalles, decisiones y formularios cortos que se resuelven y se cierran. Las tareas largas con dirección propia
 * (editor de evento, contacto, apariencia) siguen siendo páginas: un modal no reemplaza a la navegación.
 *
 * - `busy`: mientras se guarda no se puede cerrar (ni con Esc ni tocando el fondo) para no perder la respuesta del servidor.
 * - `onClose`: el padre decide qué pasa al cerrar; el modal nunca se cierra solo.
 */
export function Modal({
  title, lead, onClose, children, footer, size = "md", busy = false, label, dismissOnBackdrop = true,
}: {
  title: ReactNode;
  /** Línea de apoyo bajo el título (p. ej. el estado de un pedido). */
  lead?: ReactNode;
  onClose: () => void;
  children: ReactNode;
  /** Acciones fijas al pie: siempre a la vista aunque el contenido se desplace. */
  footer?: ReactNode;
  size?: "sm" | "md" | "lg";
  busy?: boolean;
  /** Nombre accesible si el título no alcanza (por defecto se usa el título). */
  label?: string;
  /** `false` en las ventanas con un formulario: un clic suelto en el fondo no debe borrar lo escrito (Esc, la X y «Cancelar» siguen cerrando). */
  dismissOnBackdrop?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const closeRef = useRef(onClose);
  const busyRef = useRef(busy);
  useEffect(() => { closeRef.current = onClose; busyRef.current = busy; });

  useEffect(() => {
    const dlg = ref.current;
    if (!dlg) return;
    const focused = document.activeElement instanceof HTMLElement && document.activeElement !== document.body ? document.activeElement : null;
    const opener = lastTrigger instanceof HTMLElement && lastTrigger.isConnected ? lastTrigger : focused;
    if (!dlg.open) dlg.showModal();
    // El foco inicial por defecto es el primer control (la X). Una ventana puede pedir otro con data-autofocus (p. ej. «Conservar»).
    dlg.querySelector<HTMLElement>("[data-autofocus]")?.focus();
    return () => {
      if (dlg.open) dlg.close();
      // Si el control que la abrió sigue en pantalla, el foco vuelve a él; si ya no está (p. ej. la fila se actualizó), queda en el contenido.
      if (opener?.isConnected) opener.focus();
      else document.getElementById("contenido")?.focus();
    };
  }, []);

  // Un clic sobre el fondo cierra; un arrastre que empieza adentro (seleccionar texto) y termina afuera, no.
  const downOnBackdrop = useRef(false);
  const tryClose = () => { if (!busyRef.current) closeRef.current(); };

  return (
    <dialog
      ref={ref}
      className={`mdl mdl--${size}`}
      aria-labelledby={label ? undefined : titleId}
      aria-label={label}
      onCancel={(e) => { e.preventDefault(); tryClose(); }}
      onMouseDown={(e) => { downOnBackdrop.current = e.target === e.currentTarget; }}
      onClick={(e) => { if (dismissOnBackdrop && e.target === e.currentTarget && downOnBackdrop.current) tryClose(); }}
    >
      <div className="mdl__panel">
        <header className="mdl__head">
          <div className="mdl__titles">
            <h2 id={titleId} className="mdl__title">{title}</h2>
            {lead ? <div className="mdl__lead">{lead}</div> : null}
          </div>
          <button type="button" className="iconbtn" aria-label="Cerrar ventana" disabled={busy} onClick={tryClose}><Icon name="close" /></button>
        </header>
        <div className="mdl__body">{children}</div>
        {footer ? <footer className="mdl__foot">{footer}</footer> : null}
      </div>
    </dialog>
  );
}

/**
 * Confirmación de una acción que no se puede deshacer. Nombra lo que se va a perder y ofrece dos botones con verbo
 * («Borrar tanda», «Conservar»), nunca «Aceptar / Cancelar». El foco arranca en «Conservar»: borrar exige intención.
 */
export function ConfirmDialog({
  title, children, confirmLabel, keepLabel = "Conservar", onConfirm, onClose, busy = false, error, danger = false,
}: {
  title: ReactNode;
  children: ReactNode;
  confirmLabel: string;
  keepLabel?: string;
  onConfirm: () => void;
  onClose: () => void;
  busy?: boolean;
  error?: string | null;
  /** Acción destructiva sin vuelta atrás (borrar un evento): el botón de confirmar va en rojo. */
  danger?: boolean;
}) {
  return (
    <Modal
      size="sm"
      title={title}
      onClose={onClose}
      busy={busy}
      footer={(
        <>
          <Button data-autofocus onClick={onClose} disabled={busy}>{keepLabel}</Button>
          <Button variant={danger ? "danger" : "ghost"} onClick={onConfirm} disabled={busy} aria-busy={busy}>{busy ? "Procesando…" : confirmLabel}</Button>
        </>
      )}
    >
      <div className="stack">
        <div>{children}</div>
        {error ? <div role="alert" className="alert"><Icon name="warn" width={26} height={26} /><div>{error}</div></div> : null}
      </div>
    </Modal>
  );
}
