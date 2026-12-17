"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

/** «Mi cuenta» (y sus subpáginas) es una zona de trabajo del comprador: no lleva el pie del sitio. */
export function HideOnAccount({ children }: { children: ReactNode }) {
  const path = usePathname();
  if (path === "/cuenta" || path.startsWith("/cuenta/")) return null;
  return <>{children}</>;
}
