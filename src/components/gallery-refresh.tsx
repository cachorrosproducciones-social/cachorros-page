"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { refreshGalleryAction } from "@/app/(staff)/admin/drive/actions";

/** «Actualizar galería»: la web relee Drive cada 5 minutos por su cuenta; esto lo adelanta (carpetas nuevas, fotos o videos recién subidos). */
export function GalleryRefresh() {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  return (
    <div className="gal-adm__act">
      <button type="button" className="btn btn--sm" disabled={pending} onClick={() => start(async () => {
        const r = await refreshGalleryAction();
        setMsg(r.ok ? { ok: true, text: "Listo: la galería ya lee Drive de nuevo." } : { ok: false, text: r.error });
        if (r.ok) router.refresh();
      })}>{pending ? "Actualizando…" : "Actualizar galería"}</button>
      <p className={msg && !msg.ok ? "err" : "small mute"} role="status" aria-live="polite">{msg?.text ?? ""}</p>
    </div>
  );
}
