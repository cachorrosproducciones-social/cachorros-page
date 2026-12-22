"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Respuesta inmediata a cualquier clic de navegación (enlaces, paginador, pestañas, filtros, buscadores y botones que envían un formulario).
 * Muchas pantallas esperan al servidor y a la base: sin esto la persona no ve nada hasta que llega el contenido, duda y vuelve a hacer clic.
 *
 * Qué hace, sin tocar cada enlace:
 *  - Una barra fina arriba que avanza mientras se espera (y se retira sola al llegar la nueva dirección).
 *  - Marca el enlace o botón tocado con `data-nav-pending` (el CSS lo tiñe, muestra un indicador y lo hace «cursor: progress»).
 *  - Atenúa el contenido del panel (`html[data-nav-busy]`, ver globals.css) con un indicador al centro: se ve que la pantalla está cambiando.
 *    Es todo del lado del navegador: no hay `loading.tsx`, porque una pantalla de espera transmitida sale con estado 200 ANTES de decidir permisos
 *    y rompería las redirecciones y los 404 del servidor (el panel no debe revelar que existe a quien no corresponde).
 *  - Un aviso para lectores de pantalla («Cargando…»), solo si la espera pasa de ~0,4 s.
 *  - Evita el doble envío de formularios nativos (cerrar sesión, desconectar Drive, buscadores).
 * Los indicadores aparecen con un retardo de ~120 ms (CSS): las navegaciones rápidas no parpadean.
 * No interviene con las descargas, `/api`, enlaces a otra pestaña, a otro sitio, ni con los mismos que ya están en pantalla.
 * Los formularios que ya manejan su propio estado (`preventDefault` + `disabled`) quedan afuera: no los duplica.
 */
const SAFETY_MS = 20_000;
const SKIP_PATH = /^\/(api)(\/|$)/;

const keyOf = (path: string, search: string) => `${path}${search}`;

export function NavFeedback() {
  const path = usePathname();
  const search = useSearchParams().toString();
  const here = keyOf(path, search);

  const [active, setActive] = useState(false);
  const [announce, setAnnounce] = useState(false);
  const startKey = useRef<string | null>(null);
  const marked = useRef<Element | null>(null);
  const safety = useRef<number | undefined>(undefined);
  const speak = useRef<number | undefined>(undefined);

  const finish = useCallback(() => {
    startKey.current = null;
    window.clearTimeout(safety.current);
    window.clearTimeout(speak.current);
    marked.current?.removeAttribute("data-nav-pending");
    marked.current = null;
    document.documentElement.removeAttribute("data-nav-busy");
    document.querySelectorAll("form[data-nav-submitting]").forEach((f) => f.removeAttribute("data-nav-submitting"));
    setActive(false);
    setAnnounce(false);
  }, []);

  const begin = useCallback((current: string, mark?: Element | null) => {
    startKey.current = current;
    marked.current?.removeAttribute("data-nav-pending");
    marked.current = mark ?? null;
    mark?.setAttribute("data-nav-pending", "");
    document.documentElement.setAttribute("data-nav-busy", "");
    setActive(true);
    window.clearTimeout(speak.current);
    speak.current = window.setTimeout(() => setAnnounce(true), 400);
    window.clearTimeout(safety.current);
    safety.current = window.setTimeout(finish, SAFETY_MS);
  }, [finish]);

  // Llegó la dirección nueva (o cambió solo el filtro/página): se termina.
  useEffect(() => {
    if (startKey.current !== null && startKey.current !== here) finish();
  }, [here, finish]);

  useEffect(() => {
    const current = () => keyOf(location.pathname, location.search.replace(/^\?$/, ""));

    const onClick = (e: MouseEvent) => {
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!a || (a.target && a.target !== "_self") || a.hasAttribute("download") || a.getAttribute("aria-disabled") === "true") return;
      let url: URL;
      try { url = new URL(a.href, location.href); } catch { return; }
      if (url.origin !== location.origin || SKIP_PATH.test(url.pathname)) return;
      if (url.hash && url.pathname === location.pathname && url.search === location.search) return; // ancla dentro de la misma página
      if (keyOf(url.pathname, url.search) === current()) return; // ya está acá
      begin(current(), a);
    };

    const onPop = () => { if (keyOf(location.pathname, location.search) !== startKey.current) begin(current()); };

    // Formularios nativos (sin JavaScript propio): cerrar sesión, desconectar, buscadores con método GET.
    const guard = (e: Event) => { if ((e.target as HTMLFormElement | null)?.hasAttribute?.("data-nav-submitting")) e.preventDefault(); };
    const onSubmit = (e: SubmitEvent) => {
      if (e.defaultPrevented) return; // lo maneja el componente (estado propio)
      const form = e.target as HTMLFormElement | null;
      if (!form || form.target === "_blank") return;
      try { if (new URL(form.action, location.href).origin !== location.origin) return; } catch { return; }
      form.setAttribute("data-nav-submitting", "");
      begin(current(), e.submitter ?? form.querySelector("button[type=submit], button:not([type])"));
    };
    // Si la página vuelve desde la caché del navegador (atrás/adelante), nada debe quedar «cargando».
    const onShow = (e: PageTransitionEvent) => { if (e.persisted) finish(); };

    document.addEventListener("click", onClick, true);
    document.addEventListener("submit", guard, true);
    document.addEventListener("submit", onSubmit);
    window.addEventListener("popstate", onPop);
    window.addEventListener("pageshow", onShow);
    return () => {
      document.removeEventListener("click", onClick, true);
      document.removeEventListener("submit", guard, true);
      document.removeEventListener("submit", onSubmit);
      window.removeEventListener("popstate", onPop);
      window.removeEventListener("pageshow", onShow);
      window.clearTimeout(safety.current);
      window.clearTimeout(speak.current);
    };
  }, [begin, finish]);

  return (
    <>
      <div className="navbar" data-active={active ? "" : undefined} aria-hidden="true" />
      <div className="sr-only" role="status" aria-live="polite">{announce ? "Cargando…" : ""}</div>
    </>
  );
}
