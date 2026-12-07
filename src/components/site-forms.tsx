"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition, type CSSProperties } from "react";
import { saveContactAction, saveHeroAction, saveThemeAction } from "@/app/(staff)/admin/sitio/actions";
import { THEME_IDS, THEMES, type ThemeId } from "@/lib/themes";
import { Field } from "./field";
import { Icon } from "./icons";
import { Button } from "./ui";

type Msg = { ok: boolean; text: string } | null;

function Notice({ msg }: { msg: Msg }) {
  if (!msg) return null;
  return <div role={msg.ok ? "status" : "alert"} className="alert"><Icon name={msg.ok ? "ok" : "warn"} width={26} height={26} /><div>{msg.text}</div></div>;
}

export interface ContactValues {
  whatsappNumber: string; whatsappMessage: string; contactEmail: string; contactPhone: string; contactAddress: string;
  instagramUrl: string; facebookUrl: string; tiktokUrl: string; youtubeUrl: string;
}

/** Contacto y redes sociales. Lo que se deja vacío no se muestra en el sitio. */
export function ContactForm({ initial }: { initial: ContactValues }) {
  const router = useRouter();
  const [v, setV] = useState(initial);
  const [msg, setMsg] = useState<Msg>(null);
  const [pending, start] = useTransition();
  const set = (k: keyof ContactValues) => (e: { target: { value: string } }) => setV((p) => ({ ...p, [k]: e.target.value }));

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    start(async () => {
      const res = await saveContactAction(v);
      setMsg(res.ok ? { ok: true, text: "Guardado. El sitio ya muestra los datos nuevos." } : { ok: false, text: res.error });
      if (res.ok) router.refresh();
    });
  }

  return (
    <form onSubmit={submit} className="stack-lg" noValidate>
      <Notice msg={msg} />
      <fieldset className="card stack" style={{ margin: 0 }}>
        <legend className="h-ui">WhatsApp</legend>
        <Field label="Número de WhatsApp" hint="Con código de país. Es el del botón verde flotante y el del pie del sitio." inputMode="tel" autoComplete="off" value={v.whatsappNumber} onChange={set("whatsappNumber")} />
        <Field label="Mensaje inicial" hint="Aparece escrito cuando alguien toca el botón." multiline value={v.whatsappMessage} onChange={set("whatsappMessage")} />
      </fieldset>
      <fieldset className="card stack" style={{ margin: 0 }}>
        <legend className="h-ui">Contacto en el pie</legend>
        <Field label="Correo de contacto" type="email" autoComplete="off" value={v.contactEmail} onChange={set("contactEmail")} />
        <Field label="Teléfono" inputMode="tel" autoComplete="off" value={v.contactPhone} onChange={set("contactPhone")} />
        <Field label="Dirección o zona" hint="Por ejemplo: Alta Gracia, Córdoba." autoComplete="off" value={v.contactAddress} onChange={set("contactAddress")} />
      </fieldset>
      <fieldset className="card stack" style={{ margin: 0 }}>
        <legend className="h-ui">Redes sociales</legend>
        <Field label="Instagram" hint="Dirección completa, con https://" inputMode="url" autoComplete="off" value={v.instagramUrl} onChange={set("instagramUrl")} />
        <Field label="Facebook" inputMode="url" autoComplete="off" value={v.facebookUrl} onChange={set("facebookUrl")} />
        <Field label="TikTok" inputMode="url" autoComplete="off" value={v.tiktokUrl} onChange={set("tiktokUrl")} />
        <Field label="YouTube" inputMode="url" autoComplete="off" value={v.youtubeUrl} onChange={set("youtubeUrl")} />
      </fieldset>
      <div className="tools"><Button type="submit" disabled={pending}>{pending ? "Guardando…" : "Guardar cambios"}</Button></div>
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
      setMsg(res.ok ? { ok: true, text: "Guardado. La portada ya muestra los textos nuevos." } : { ok: false, text: res.error });
      if (res.ok) router.refresh();
    });
  }

  return (
    <form onSubmit={submit} className="card stack" noValidate aria-label="Textos de la portada">
      <h2 className="h-ui">Textos</h2>
      <Notice msg={msg} />
      <Field label="Título" hint="Es el titular grande de la portada." value={v.heroTitle} maxLength={120} onChange={(e) => setV((p) => ({ ...p, heroTitle: e.target.value }))} />
      <Field label="Bajada" hint="Una línea debajo del título. Podés dejarla vacía." value={v.heroSubtitle} maxLength={200} onChange={(e) => setV((p) => ({ ...p, heroSubtitle: e.target.value }))} />
      <div className="tools"><Button type="submit" disabled={pending}>{pending ? "Guardando…" : "Guardar textos"}</Button><a className="btn btn--ghost" href="/" target="_blank" rel="noopener noreferrer">Ver el sitio<span className="sr-only"> (se abre en una pestaña nueva)</span></a></div>
    </form>
  );
}

/** Temas por temática: cada tarjeta muestra el acento real (botón y sello) sobre el fondo oscuro. */
export function ThemePicker({ initial }: { initial: ThemeId }) {
  const router = useRouter();
  const [sel, setSel] = useState<ThemeId>(initial);
  const [msg, setMsg] = useState<Msg>(null);
  const [pending, start] = useTransition();

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    start(async () => {
      const res = await saveThemeAction({ theme: sel });
      setMsg(res.ok ? { ok: true, text: `Tema «${THEMES[sel].label}» aplicado. Todo el sitio ya lo muestra.` } : { ok: false, text: res.error });
      if (res.ok) router.refresh();
    });
  }

  return (
    <form onSubmit={submit} className="stack-lg">
      <Notice msg={msg} />
      <div className="themes" role="radiogroup" aria-label="Tema del sitio">
        {THEME_IDS.map((id) => {
          const t = THEMES[id];
          const style = { "--hot": t.hot, "--hot-hi": t.hotHi } as CSSProperties;
          return (
            <label key={id} className="theme" style={style} data-on={sel === id ? "true" : undefined}>
              <input type="radio" name="theme" value={id} checked={sel === id} onChange={() => setSel(id)} />
              <span className="theme__demo" aria-hidden="true">
                <span className="theme__date">12<small>DIC</small></span>
                <span className="theme__btn">Sacá tu entrada</span>
              </span>
              <span className="theme__name">{t.label}{initial === id ? <em> · actual</em> : null}</span>
              <span className="theme__desc">{t.description}</span>
            </label>
          );
        })}
      </div>
      <p className="hint">El tema cambia los botones de compra, la fecha destacada y los resaltes. El fondo, los textos y las fotos siguen igual.</p>
      <div className="tools"><Button type="submit" disabled={pending || sel === initial}>{pending ? "Aplicando…" : "Aplicar tema"}</Button></div>
    </form>
  );
}
