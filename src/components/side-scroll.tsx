"use client";

import { useEffect } from "react";

/** En el teléfono la navegación del panel es una barra horizontal: al entrar, centra la pantalla actual para que se vea dónde estás. */
export function SideScroll() {
  useEffect(() => {
    const el = document.querySelector<HTMLElement>(".side a[aria-current]");
    el?.scrollIntoView({ inline: "center", block: "nearest", behavior: "instant" as ScrollBehavior });
  }, []);
  return null;
}
