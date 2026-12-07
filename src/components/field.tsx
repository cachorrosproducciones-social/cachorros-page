"use client";

import { useId, type ComponentProps, type ReactNode } from "react";
import { Icon } from "./icons";

type FieldProps = { label: ReactNode; hint?: ReactNode; error?: string | undefined; multiline?: boolean } & Omit<ComponentProps<"input">, "className" | "id">;

/** Etiqueta visible, ayuda y error asociados por aria-describedby. El error nombra el problema y cómo salir. */
export function Field({ label, hint, error, multiline, ...rest }: FieldProps) {
  const id = useId();
  const hintId = hint ? `${id}-h` : undefined;
  const errId = error ? `${id}-e` : undefined;
  const describedBy = [hintId, errId].filter(Boolean).join(" ") || undefined;
  const common = { id, className: "input", "aria-invalid": error ? true : undefined, "aria-describedby": describedBy } as const;
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {multiline ? <textarea {...common} {...(rest as ComponentProps<"textarea">)} /> : <input {...common} {...rest} />}
      {hint ? <span id={hintId} className="hint">{hint}</span> : null}
      {error ? <span id={errId} className="err"><Icon name="warn" />{error}</span> : null}
    </div>
  );
}

export function Check({ children, ...rest }: { children: ReactNode } & Omit<ComponentProps<"input">, "type" | "className">) {
  return (
    <label className="check">
      <input type="checkbox" {...rest} />
      <span>{children}</span>
    </label>
  );
}
