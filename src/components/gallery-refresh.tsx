"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { refreshGalleryAction } from "@/app/(staff)/admin/drive/actions";
import { useToast } from "./toast";

/** «Actualizar galería»: la web relee Drive cada 5 minutos por su cuenta; esto lo adelanta (carpetas nuevas, fotos o videos recién subidos). */
export function GalleryRefresh() {
  const router = useRouter();
  const [pending, start] = useTransition();
  const toast = useToast();
  return (
    <div className="gal-adm__act">
      <button type="button" className="btn btn--sm" disabled={pending} onClick={() => start(async () => {
        const r = await refreshGalleryAction();
        if (r.ok) { toast.success("La galería ya lee Drive de nuevo.", { title: "Galería actualizada" }); router.refresh(); }
        else toast.error(r.error, { title: "No se pudo actualizar la galería" });
      })}>{pending ? "Actualizando…" : "Actualizar galería"}</button>
    </div>
  );
}
