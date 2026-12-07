"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Icon } from "./icons";

const LINKS = [
  { href: "/", label: "Inicio" },
  { href: "/eventos", label: "Agenda" },
  { href: "/galeria", label: "Galería" },
];

const isActive = (path: string, href: string) => (href === "/" ? path === "/" : path === href || path.startsWith(`${href}/`));

export function SiteNav({ ctaHref }: { ctaHref: string }) {
  const path = usePathname();
  const ref = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);

  // Cierra la hoja al navegar.
  useEffect(() => { ref.current?.close(); }, [path]);

  return (
    <>
      <nav className="nav-desk" aria-label="Principal">
        {LINKS.map((l) => (
          <Link key={l.href} href={l.href} className="nl" aria-current={isActive(path, l.href) ? "page" : undefined}>{l.label}</Link>
        ))}
        <Link href="/cuenta/entradas" className="nl" aria-current={isActive(path, "/cuenta/entradas") ? "page" : undefined}>Mis entradas</Link>
        <Link href={ctaHref} className="btn btn--sm btn--hot">Sacá tu entrada</Link>
      </nav>

      <div className="mobile-only" style={{ display: "flex", alignItems: "center" }}>
        <Link href="/registro" className="iconbtn" aria-label="Mi cuenta"><Icon name="user" /></Link>
        <button ref={trigger} type="button" className="iconbtn" aria-label="Abrir menú" aria-haspopup="dialog" aria-expanded={open} onClick={() => ref.current?.showModal()}>
          <Icon name="menu" />
        </button>
      </div>

      {/* <dialog> nativo: atrapa el foco, cierra con Esc y devuelve el foco al botón. */}
      <dialog ref={ref} className="sheet-dlg" aria-label="Menú" onClose={() => { setOpen(false); trigger.current?.focus(); }} onToggle={(e) => setOpen((e.currentTarget as HTMLDialogElement).open)}
        onClick={(e) => { if (e.target === e.currentTarget) ref.current?.close(); }}>
        <div className="sheet">
          <button type="button" className="iconbtn" style={{ justifySelf: "end" }} aria-label="Cerrar menú" onClick={() => ref.current?.close()}><Icon name="close" /></button>
          <Link href="/">Inicio</Link>
          <Link href="/eventos">Agenda</Link>
          <Link href="/galeria">Galería</Link>
          <Link href="/cuenta/entradas">Mis entradas</Link>
        </div>
      </dialog>
    </>
  );
}
