"use client";

import { useFormStatus } from "react-dom";
import type { ComponentProps } from "react";
import { Button } from "./ui";

/** Botón de envío de un formulario con acción de servidor: se desactiva y cambia el texto mientras el servidor responde (evita el doble clic). */
export function SubmitButton({ children, pendingLabel = "Enviando…", ...rest }: ComponentProps<typeof Button> & { pendingLabel?: string }) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" {...rest} disabled={pending || rest.disabled} aria-busy={pending}>
      {pending ? pendingLabel : children}
    </Button>
  );
}
