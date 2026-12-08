"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Icon } from "./icons";

/** Lo que se guarda del salón: viaja a la acción del servidor, que busca o crea el salón. */
export interface PlaceValue { text: string; name: string; city: string; address: string; picked: boolean }
interface Suggestion { placeId: string; main: string; secondary: string }

export const EMPTY_PLACE: PlaceValue = { text: "", name: "", city: "", address: "", picked: false };

/** Texto escrito a mano («Salón X, Alta Gracia»): primer tramo = nombre, segundo = ciudad (si falta, Córdoba). */
export function parsePlaceText(text: string): { name: string; city: string; address: string } {
  const parts = text.split(",").map((p) => p.trim()).filter(Boolean);
  return { name: parts[0] ?? "", city: parts[1] ?? "Córdoba", address: text.trim() };
}

/** Valor final a guardar: el lugar elegido de la lista o, si se escribió a mano, lo que se pueda deducir del texto. */
export function resolvePlace(v: PlaceValue) {
  return v.picked && v.name && v.city ? { name: v.name, city: v.city, address: v.address } : parsePlaceText(v.text);
}

const newToken = () => crypto.randomUUID();

/**
 * Dirección del salón con sugerencias de Google Maps (vía `/api/admin/lugares`, la clave queda en el servidor).
 * Patrón combobox (role=combobox + listbox, flechas, Enter, Esc). Esc con la lista abierta solo cierra la lista, no la ventana.
 * Sin clave configurada o sin red, es un campo de texto común: se puede escribir «Nombre, Ciudad».
 */
export function PlaceInput({ value, onChange, label = "Dirección del salón", error }: { value: PlaceValue; onChange: (v: PlaceValue) => void; label?: string; error?: string }) {
  const id = useId();
  const [items, setItems] = useState<Suggestion[]>([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [loading, setLoading] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [configured, setConfigured] = useState<boolean | null>(null);
  const token = useRef(newToken());
  const seq = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  function search(text: string) {
    if (timer.current) clearTimeout(timer.current);
    if (text.trim().length < 3 || configured === false) { setItems([]); setOpen(false); setLoading(false); return; }
    setLoading(true);
    timer.current = setTimeout(async () => {
      const mine = ++seq.current;
      try {
        const res = await fetch(`/api/admin/lugares?q=${encodeURIComponent(text.trim())}&token=${token.current}`, { cache: "no-store" });
        const data = (await res.json()) as { configured?: boolean; items?: Suggestion[]; error?: string };
        if (mine !== seq.current) return; // llegó una respuesta vieja
        if (data.configured === false) { setConfigured(false); setItems([]); setOpen(false); return; }
        setConfigured(true);
        setNote(res.ok ? null : data.error ?? "No pudimos buscar. Escribí la dirección a mano.");
        const list = res.ok ? data.items ?? [] : [];
        setItems(list); setActive(-1); setOpen(list.length > 0);
      } catch {
        if (mine === seq.current) { setNote("No pudimos buscar. Escribí la dirección a mano."); setItems([]); setOpen(false); }
      } finally { if (mine === seq.current) setLoading(false); }
    }, 300);
  }

  async function pick(s: Suggestion) {
    setOpen(false); setItems([]);
    const fallback = { text: [s.main, s.secondary].filter(Boolean).join(", "), name: s.main, city: s.secondary.split(",")[0]?.trim() ?? "", address: [s.main, s.secondary].filter(Boolean).join(", "), picked: true };
    onChange(fallback);
    try {
      const res = await fetch(`/api/admin/lugares?placeId=${encodeURIComponent(s.placeId)}&token=${token.current}`, { cache: "no-store" });
      if (res.ok) {
        const d = (await res.json()) as { name?: string; city?: string; address?: string };
        onChange({ text: fallback.text, name: d.name || fallback.name, city: d.city || fallback.city, address: d.address || fallback.address, picked: true });
      }
    } catch { /* queda lo que ya se dedujo de la sugerencia */ }
    token.current = newToken(); // la sesión de búsqueda terminó con la elección
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Escape" && open) { e.preventDefault(); e.stopPropagation(); setOpen(false); return; }
    if (!open || items.length === 0) return;
    if (e.key === "ArrowDown") { e.preventDefault(); setActive((a) => (a + 1) % items.length); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setActive((a) => (a <= 0 ? items.length - 1 : a - 1)); }
    else if (e.key === "Enter" && active >= 0) { e.preventDefault(); void pick(items[active]!); }
  }

  const listId = `${id}-l`;
  const hint = value.picked ? <><Icon name="ok" width={16} height={16} /> {value.address || value.text}</> : configured === false ? "Escribí «Nombre del salón, Ciudad». Más adelante vas a poder elegirla desde Google Maps." : "Empezá a escribir y elegí una opción de la lista. Se muestra en el sitio y en las entradas.";

  return (
    <div className="field place">
      <label htmlFor={id}>{label}</label>
      <div className="place__box">
        <input
          id={id}
          className="input"
          role="combobox"
          aria-expanded={open}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={open && active >= 0 ? `${id}-o${active}` : undefined}
          aria-invalid={error ? true : undefined}
          aria-describedby={`${id}-h${error ? ` ${id}-e` : ""}`}
          autoComplete="off"
          placeholder="Ej.: Av. San Martín 123, Alta Gracia"
          value={value.text}
          onChange={(e) => { onChange({ ...EMPTY_PLACE, text: e.target.value }); search(e.target.value); }}
          onKeyDown={onKeyDown}
          onBlur={() => setTimeout(() => setOpen(false), 120)}
          onFocus={() => { if (items.length) setOpen(true); }}
        />
        {loading ? <span className="place__spin" aria-hidden="true" /> : null}
        <ul id={listId} role="listbox" aria-label="Direcciones sugeridas" className="place__list" hidden={!open}>
          {items.map((s, i) => (
            <li key={s.placeId} id={`${id}-o${i}`} role="option" aria-selected={i === active} className="place__opt" onMouseDown={(e) => { e.preventDefault(); void pick(s); }} onMouseEnter={() => setActive(i)}>
              <Icon name="pin" width={18} height={18} />
              <span><b>{s.main}</b><small>{s.secondary}</small></span>
            </li>
          ))}
          <li role="presentation" className="place__attr">Buscador de Google Maps</li>
        </ul>
      </div>
      <span id={`${id}-h`} className="hint" aria-live="polite">{note ?? hint}</span>
      {error ? <span id={`${id}-e`} className="err"><Icon name="warn" />{error}</span> : null}
    </div>
  );
}
