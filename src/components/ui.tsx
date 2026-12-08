import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { Icon, type IconName } from "./icons";

export type StatusKind = "ok" | "wait" | "warn" | "no" | "off";
const STATUS_ICON: Partial<Record<StatusKind, IconName>> = { ok: "ok", wait: "wait", warn: "warn", no: "no" };

/** Estado con forma + palabra + tratamiento propio: nunca depende solo del color. */
export function Status({ kind, children, className = "" }: { kind: StatusKind; children: ReactNode; className?: string }) {
  const icon = STATUS_ICON[kind];
  return (
    <span className={`status status--${kind} ${className}`.trim()}>
      {icon ? <Icon name={icon} width={18} height={18} /> : null}
      {children}
    </span>
  );
}

type Variant = "primary" | "ghost" | "hot" | "danger";
const cls = (variant: Variant, block?: boolean, small?: boolean, large?: boolean) =>
  ["btn", variant === "ghost" ? "btn--ghost" : "", variant === "hot" ? "btn--hot" : "", variant === "danger" ? "btn--danger" : "", block ? "btn--block" : "", small ? "btn--sm" : "", large ? "btn--lg" : ""].filter(Boolean).join(" ");

type Common = { variant?: Variant; block?: boolean; small?: boolean; large?: boolean; icon?: IconName; children: ReactNode };

export function LinkButton({ href, variant = "primary", block, small, large, icon, children, ...rest }: Common & { href: string } & Omit<ComponentProps<typeof Link>, "href" | "className" | "children">) {
  return (
    <Link href={href} className={cls(variant, block, small, large)} {...rest}>
      {children}
      {icon ? <Icon name={icon} width={20} height={20} /> : null}
    </Link>
  );
}

export function Button({ variant = "primary", block, small, icon, children, type = "button", ...rest }: Common & Omit<ComponentProps<"button">, "className" | "children">) {
  return (
    <button type={type} className={cls(variant, block, small)} {...rest}>
      {icon ? <Icon name={icon} width={20} height={20} /> : null}
      {children}
    </button>
  );
}
