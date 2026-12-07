"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { moveSlideAction, removeSlideAction } from "@/app/(staff)/admin/sitio/actions";
import { Icon } from "./icons";
import { Button } from "./ui";

/**
 * Orden y baja de una imagen del carrusel de la portada. Va al pie de su tarjeta de reemplazo.
 * Quitar pide confirmación en dos pasos (sin diálogo modal) y la base impide dejar la portada sin imágenes.
 */
export function SlideTools({ position, count }: { position: number; count: number }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [confirm, setConfirm] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function run(fn: () => Promise<{ ok: boolean; error?: string }>) {
    setError(null);
    start(async () => {
      const res = await fn();
      if (!res.ok) setError(res.error ?? "No pudimos completar el cambio. Probá de nuevo.");
      else { setConfirm(false); router.refresh(); }
    });
  }

  return (
    <>
      {position > 1 ? <Button variant="ghost" small disabled={pending} onClick={() => run(() => moveSlideAction(position, -1))} aria-label={`Mover la imagen ${position} antes`}>Antes</Button> : null}
      {position < count ? <Button variant="ghost" small disabled={pending} onClick={() => run(() => moveSlideAction(position, 1))} aria-label={`Mover la imagen ${position} después`}>Después</Button> : null}
      {count > 1 ? (
        confirm ? (
          <>
            <Button variant="ghost" small disabled={pending} onClick={() => run(() => removeSlideAction(position))}>{pending ? "Quitando…" : `Sí, quitar la imagen ${position}`}</Button>
            <Button variant="ghost" small disabled={pending} onClick={() => setConfirm(false)}>Cancelar</Button>
          </>
        ) : <Button variant="ghost" small disabled={pending} onClick={() => setConfirm(true)}>Quitar</Button>
      ) : null}
      {error ? <p role="alert" className="err" style={{ flexBasis: "100%" }}><Icon name="warn" />{error}</p> : null}
    </>
  );
}
