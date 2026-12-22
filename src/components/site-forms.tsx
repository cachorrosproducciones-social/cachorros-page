"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition, type CSSProperties } from "react";
import { resetAccentAction, saveAccentAction, saveContactAction, saveHeroAction } from "@/app/(staff)/admin/sitio/actions";
import { DEFAULT_ACCENT, DEFAULT_OPACITY, deriveAccent, hexToHsl, hslToHex, isHexColor, MIN_OPACITY } from "@/lib/themes";
import { Field } from "./field";
import { Announce, type Outcome } from "./toast";
import { Icon } from "./icons";
import { SocialIcon, type SocialNet } from "./social-links";
import { Button } from "./ui";

type Msg = Outcome;

/** El resultado se muestra como aviso abajo a la izquierda (toast.tsx), no dentro del formulario. */
function Notice({ msg }: { msg: Msg }) { return <Announce msg={msg} />; }

export interface ContactValues {
  whatsappNumber: string; whatsappMessage: string; contactEmail: string; contactPhone: string; contactAddress: string; footerTagline: string;
  instagramUrl: string; facebookUrl: string; tiktokUrl: string; youtubeUrl: string;
}

/** Igual que lo guarda el servidor, para saber si queda algo sin guardar. */
function clean(v: ContactValues): ContactValues {
  const out = { ...v };
  for (const k of Object.keys(out) as (keyof ContactValues)[]) out[k] = out[k].trim();
  out.whatsappNumber = out.whatsappNumber.replace(/\D/g, "");
  return out;
}

const netLabel = (net: SocialNet, name: string) => <span className="cform__net"><SocialIcon net={net} />{name}</span>;

/** Contacto y redes sociales. Lo que se deja vacío no se muestra en el sitio. */
export function ContactForm({ initial }: { initial: ContactValues }) {
  const router = useRouter();
  const [v, setV] = useState(initial);
  const [saved, setSaved] = useState(initial);
  const [msg, setMsg] = useState<Msg>(null);
  const [pending, start] = useTransition();
  const dirty = (Object.keys(v) as (keyof ContactValues)[]).some((k) => v[k] !== saved[k]);
  const set = (k: keyof ContactValues) => (e: { target: { value: string } }) => {
    setV((p) => ({ ...p, [k]: e.target.value }));
    setMsg((m) => (m?.ok ? null : m));
  };

  // Recargar o cerrar la pestaña con cambios sin guardar pide confirmación.
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    const sent = v;
    start(async () => {
      const res = await saveContactAction(sent);
      setMsg(res.ok ? { ok: true, title: "Contacto guardado", text: "El sitio ya muestra los datos nuevos." } : { ok: false, title: "No se pudo guardar el contacto", text: res.error });
      if (!res.ok) return;
      const stored = clean(sent);
      setSaved(stored);
      setV((now) => (now === sent ? stored : now)); // lo escrito mientras se guardaba no se pisa
      router.refresh();
    });
  }

  return (
    <form onSubmit={submit} className="cform" noValidate>
      <div className="cform__cols">
        <div className="cform__col">
          <fieldset className="card stack">
            <legend className="h-ui">WhatsApp</legend>
            <Field label="Número de WhatsApp" hint="Con código de país. Es el del botón verde flotante y el del pie del sitio." inputMode="tel" autoComplete="off" value={v.whatsappNumber} onChange={set("whatsappNumber")} />
            <Field label="Mensaje inicial" hint="Aparece escrito cuando alguien toca el botón." multiline value={v.whatsappMessage} onChange={set("whatsappMessage")} />
          </fieldset>
          <fieldset className="card stack">
            <legend className="h-ui">Redes sociales <span className="hint">· dirección completa, con https://</span></legend>
            <div className="cform__pair">
              <Field label={netLabel("instagram", "Instagram")} inputMode="url" autoComplete="off" value={v.instagramUrl} onChange={set("instagramUrl")} />
              <Field label={netLabel("facebook", "Facebook")} inputMode="url" autoComplete="off" value={v.facebookUrl} onChange={set("facebookUrl")} />
              <Field label={netLabel("tiktok", "TikTok")} inputMode="url" autoComplete="off" value={v.tiktokUrl} onChange={set("tiktokUrl")} />
              <Field label={netLabel("youtube", "YouTube")} inputMode="url" autoComplete="off" value={v.youtubeUrl} onChange={set("youtubeUrl")} />
            </div>
          </fieldset>
        </div>
        <div className="cform__col">
          <fieldset className="card stack">
            <legend className="h-ui">Contacto en el pie</legend>
            <Field label="Frase del pie de página" hint="Aparece debajo del logo. Dejala vacía para ocultarla." multiline maxLength={160} value={v.footerTagline} onChange={set("footerTagline")} />
            <div className="cform__pair">
              <Field label="Correo de contacto" type="email" autoComplete="off" value={v.contactEmail} onChange={set("contactEmail")} />
              <Field label="Teléfono" inputMode="tel" autoComplete="off" value={v.contactPhone} onChange={set("contactPhone")} />
            </div>
            <Field label="Dirección o zona" hint="Por ejemplo: Alta Gracia, Córdoba." autoComplete="off" value={v.contactAddress} onChange={set("contactAddress")} />
          </fieldset>
        </div>
      </div>
      <div className="cform__bar">
        <Notice msg={msg} />
        <div className="cform__actions">
          <span className="hint">{dirty ? "Hay cambios sin guardar." : "No hay cambios pendientes."}</span>
          <Button variant="ghost" onClick={() => { setV(saved); setMsg(null); }} disabled={!dirty || pending}>Descartar</Button>
          <Button type="submit" disabled={!dirty || pending}>{pending ? "Guardando…" : "Guardar cambios"}</Button>
        </div>
      </div>
    </form>
  );
}

export interface HeroValues { heroTitle: string; heroSubtitle: string }

/** Portada: título y bajada. La imagen se reemplaza en su propia tarjeta (ImageReplacer). */
export function HeroForm({ initial }: { initial: HeroValues }) {
  const router = useRouter();
  const [v, setV] = useState(initial);
  const [msg, setMsg] = useState<Msg>(null);
  const [pending, start] = useTransition();

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    start(async () => {
      const res = await saveHeroAction(v);
      setMsg(res.ok ? { ok: true, title: "Textos de la portada guardados", text: "La portada ya muestra los textos nuevos." } : { ok: false, title: "No se pudo guardar los textos", text: res.error });
      if (res.ok) router.refresh();
    });
  }

  return (
    <form onSubmit={submit} className="card stack" noValidate aria-label="Textos de la portada">
      <h2 className="h-ui">Textos</h2>
      <Notice msg={msg} />
      <Field label="Título" hint="Es el titular grande de la portada." value={v.heroTitle} maxLength={120} onChange={(e) => setV((p) => ({ ...p, heroTitle: e.target.value }))} />
      <Field label="Bajada" hint="Una línea debajo del título. Podés dejarla vacía." value={v.heroSubtitle} maxLength={200} onChange={(e) => setV((p) => ({ ...p, heroSubtitle: e.target.value }))} />
      <div className="tools"><Button type="submit" disabled={pending} aria-busy={pending}>{pending ? "Guardando…" : "Guardar textos"}</Button><a className="btn btn--ghost" href="/" target="_blank" rel="noopener noreferrer">Ver el sitio<span className="sr-only"> (se abre en una pestaña nueva)</span></a></div>
    </form>
  );
}

/** Slider rotulado con su valor, para ajustar un componente del color. */
function Range({ label, value, min, max, unit, onChange, track }: { label: string; value: number; min: number; max: number; unit: string; onChange: (v: number) => void; track?: string }) {
  return (
    <label className="range">
      <span className="range__top"><span>{label}</span><span className="range__val">{value}{unit}</span></span>
      <input type="range" min={min} max={max} value={value} onChange={(e) => onChange(Number(e.currentTarget.value))} style={track ? ({ "--track": track } as CSSProperties) : undefined} />
    </label>
  );
}

/** Color de acento libre: selector de color, tono, saturación, luminosidad y transparencia, con vista previa real y control de contraste. */
export function AccentPicker({ initialColor, initialOpacity }: { initialColor: string; initialOpacity: number }) {
  const router = useRouter();
  // El código exacto manda cuando se escribe o se elige; los deslizadores lo recalculan desde tono, saturación y luminosidad.
  const [color, setColor] = useState(initialColor);
  const [hsl, setHsl] = useState<[number, number, number]>(() => hexToHsl(initialColor));
  const [opacity, setOpacity] = useState(initialOpacity);
  const [hexText, setHexText] = useState<string | null>(null); // lo que se está tipeando en el campo de texto
  const [msg, setMsg] = useState<Msg>(null);
  const [pending, start] = useTransition();

  const accent = deriveAccent(color, opacity);
  const dirty = color !== initialColor || opacity !== initialOpacity;
  const isBase = color === DEFAULT_ACCENT && opacity === DEFAULT_OPACITY;
  const set = (i: 0 | 1 | 2) => (v: number) => { const next = hsl.map((x, j) => (j === i ? v : x)) as [number, number, number]; setHexText(null); setHsl(next); setColor(hslToHex(...next)); };
  const setExact = (hex: string) => { setHexText(null); setColor(hex); setHsl(hexToHsl(hex)); };
  const preview = { "--hot": accent.hot, "--hot-hi": accent.hotHi } as CSSProperties;

  function pickHex(v: string) {
    const h = v.trim().toLowerCase();
    setHexText(h);
    if (isHexColor(h)) setExact(h);
  }
  function run(action: () => Promise<{ ok: true } | { ok: false; error: string }>, okText: string, okTitle: string) {
    setMsg(null);
    start(async () => {
      const res = await action();
      setMsg(res.ok ? { ok: true, title: okTitle, text: okText } : { ok: false, title: "No se pudo cambiar el color", text: res.error });
      if (res.ok) router.refresh();
    });
  }
  const save = (e: React.FormEvent) => { e.preventDefault(); run(() => saveAccentAction({ color, opacity }), "Todo el sitio ya lo muestra.", "Color aplicado"); };
  const reset = () => { setExact(DEFAULT_ACCENT); setOpacity(DEFAULT_OPACITY); run(() => resetAccentAction(), "Volvió el color base de la marca.", "Color restablecido"); };

  return (
    <form onSubmit={save} className="accent stack-lg">
      <Notice msg={msg} />
      <div className="accent__grid">
        <div className="accent__controls stack">
          <div className="accent__pick">
            <label className="accent__swatch" style={{ background: color }} title="Abrir el selector de color">
              <span className="sr-only">Selector de color</span>
              <input type="color" value={color} onChange={(e) => setExact(e.currentTarget.value)} />
            </label>
            <Field label="Código del color" value={hexText ?? color} onChange={(e) => pickHex(e.currentTarget.value)} maxLength={7} spellCheck={false} autoComplete="off" hint="Por ejemplo #ff5b2e." error={hexText !== null && !isHexColor(hexText.toLowerCase()) ? "Escribí # y seis dígitos (0–9, a–f)." : undefined} />
          </div>
          <Range label="Tono" value={hsl[0]} min={0} max={360} unit="°" onChange={set(0)} track="linear-gradient(90deg,#f00,#ff0,#0f0,#0ff,#00f,#f0f,#f00)" />
          <Range label="Saturación" value={hsl[1]} min={0} max={100} unit=" %" onChange={set(1)} track={`linear-gradient(90deg,${hslToHex(hsl[0], 0, hsl[2])},${hslToHex(hsl[0], 100, hsl[2])})`} />
          <Range label="Luminosidad" value={hsl[2]} min={0} max={100} unit=" %" onChange={set(2)} track={`linear-gradient(90deg,#000,${hslToHex(hsl[0], hsl[1], 50)},#fff)`} />
          <Range label="Transparencia (opacidad)" value={opacity} min={MIN_OPACITY} max={100} unit=" %" onChange={setOpacity} track={`linear-gradient(90deg,#0a0a0a,${color})`} />
        </div>

        <div className="accent__side stack">
          <div className="accent__demo" style={preview} aria-label="Vista previa del acento">
            <span className="accent__date">12<small>DIC</small></span>
            <span className="accent__btn">Sacá tu entrada</span>
            <span className="accent__link">Próxima fecha</span>
          </div>
          <p className="accent__check" data-ok={accent.ok ? "true" : "false"} role={accent.ok ? undefined : "alert"}>
            <Icon name={accent.ok ? "ok" : "warn"} width={20} height={20} />
            {accent.ok ? `El texto de los botones se lee bien (contraste ${accent.contrast.toFixed(1)}:1).` : `Demasiado oscuro: el texto de los botones no se leería (contraste ${accent.contrast.toFixed(1)}:1, hace falta 4,5:1). Subí la luminosidad o la opacidad.`}
          </p>
        </div>
      </div>
      <div className="accent__foot">
        <p className="hint">Cambia los botones de compra, la fecha destacada y los resaltes. El fondo, los textos y las fotos siguen igual.</p>
        <div className="tools">
          <Button variant="ghost" onClick={reset} disabled={pending || (isBase && initialColor === DEFAULT_ACCENT && initialOpacity === DEFAULT_OPACITY)}>Volver al color base</Button>
          <Button type="submit" disabled={pending || !dirty || !accent.ok}>{pending ? "Aplicando…" : "Aplicar color"}</Button>
        </div>
      </div>
    </form>
  );
}
