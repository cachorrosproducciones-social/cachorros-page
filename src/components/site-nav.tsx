"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Brand } from "./brand";
import { Icon } from "./icons";

const TICKETS = { href: "/eventos", label: "Tickets", primary: true };
type NavLink = { href: string; label: string; primary?: boolean };
const LINKS: NavLink[] = [
  { href: "/", label: "Inicio" },
  { href: "/eventos", label: "Próximas fechas" },
  TICKETS,
  { href: "/#quienes-somos", label: "Quiénes somos" },
  { href: "/galeria", label: "Ustedes!" },
  { href: "#contacto", label: "Contacto" },
  { href: "/cuenta", label: "Mi cuenta" },
];

const DESKTOP_LINKS = LINKS.filter((link) => !link.primary).concat(TICKETS);

const isActive = (path: string, href: string) => path === href || (href !== "/" && path.startsWith(href + "/"));

function subscribeToScroll(onChange: () => void) {
  window.addEventListener("scroll", onChange, { passive: true });
  return () => window.removeEventListener("scroll", onChange);
}

const hasScrolled = () => window.scrollY > 0;
const atTop = () => false;

export function SiteHeader() {
  const path = usePathname();
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const scrolled = useSyncExternalStore(subscribeToScroll, hasScrolled, atTop);
  const current = (link: NavLink) => !link.primary && isActive(path, link.href) ? "page" : undefined;

  useEffect(() => { dialog.current?.close(); }, [path]);

  return (
    <header className="appbar" data-scrolled={scrolled || undefined} data-menu-open={open || undefined}>
      <Brand />
      <nav className="nav-desk" aria-label="Principal">
        {DESKTOP_LINKS.map((link) => (
          <Link key={link.label} href={link.href} aria-current={current(link)} prefetch={link.href.startsWith("/cuenta") ? false : undefined}
            className={link.primary ? "btn btn--sm btn--hot" : "nl"}>{link.label}</Link>
        ))}
      </nav>

      <div className="site-mobile-actions">
        <button ref={trigger} type="button" className="iconbtn site-menu-trigger" aria-label="Abrir menú"
          aria-haspopup="dialog" aria-controls="site-menu" aria-expanded={open} onClick={() => dialog.current?.showModal()}>
          <Icon name="menu" /><span>Menú</span>
        </button>
      </div>

      <dialog id="site-menu" ref={dialog} className="sheet-dlg" aria-label="Menú"
        onClose={() => { setOpen(false); trigger.current?.focus({ preventScroll: true }); }}
        onToggle={(event) => setOpen(event.currentTarget.open)}
        onClick={(event) => { if (event.target === event.currentTarget) dialog.current?.close(); }}>
        <div className="sheet">
          <button type="button" className="iconbtn site-menu-close" aria-label="Cerrar menú" onClick={() => dialog.current?.close()}>
            <Icon name="close" />
          </button>
          {LINKS.map((link) => (
            <Link key={link.label} href={link.href} aria-current={current(link)} prefetch={link.href.startsWith("/cuenta") ? false : undefined}
              className={link.primary ? "sheet-ticket" : undefined} onClick={() => dialog.current?.close()}>
              {link.label}{link.primary ? <Icon name="arrow" width={20} height={20} /> : null}
            </Link>
          ))}
        </div>
      </dialog>
    </header>
  );
}
