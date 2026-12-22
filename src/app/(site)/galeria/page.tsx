import type { Metadata } from "next";
import { GalleryGrid } from "@/components/gallery-grid";
import { LinkButton } from "@/components/ui";
import { listGallery } from "@/lib/catalog";
import { driveGalleryConfig, folderUrl } from "@/lib/gallery-drive";
import { coversAsGallery, listGalleryItems, type GalleryItem } from "@/lib/gallery";

export const metadata: Metadata = { title: "Ustedes!" };
export const dynamic = "force-dynamic";

export default async function GalleryPage() {
  const [editions, pieces] = await Promise.all([listGallery(), listGalleryItems()]);
  // Sin fotos ni videos cargados todavía, la galería se arma con la foto de cada edición.
  const items = pieces.length ? pieces : coversAsGallery(editions);
  // Una sección por carpeta de Drive (ya vienen en orden y solo las que tienen piezas); lo suelto va al final.
  const sections: { name: string | null; items: GalleryItem[] }[] = [];
  for (const it of items) {
    const name = it.folder ?? null;
    const s = sections.find((x) => x.name === name);
    if (s) s.items.push(it); else sections.push({ name, items: [it] });
  }
  sections.sort((a, b) => Number(a.name === null) - Number(b.name === null));
  const cfg = driveGalleryConfig();
  const driveUrl = cfg ? folderUrl(cfg.folderId) : null; // la carpeta es pública: ahí se ven todas las fotos y se pueden descargar
  return (
    <div className="page">
      <header className="audience-header stack">
        <div className="audience-head">
          <h1 className="display d-l">Ustedes!</h1>
          {driveUrl ? <LinkButton href={driveUrl} target="_blank" rel="noopener noreferrer" variant="ghost" icon="arrow">Ver la galería completa<span className="sr-only"> (se abre en Google Drive, en otra pestaña)</span></LinkButton> : null}
        </div>
        <p className="lead">Las fotos y los videos de quienes hacen la fiesta en la pista. Buscate en las noches que bailamos juntos.</p>
      </header>
      {items.length === 0 ? (
        <p className="mute">Todavía no hay fotos ni videos para mostrar.</p>
      ) : (
        sections.map((s, i) => (
          <section key={s.name ?? "otras"} className="stack gal-sec" aria-labelledby={`t-gal-${i}`}>
            {s.name || sections.length > 1 ? (
              <div className="gal-sec__head">
                <h2 id={`t-gal-${i}`} className="display d-m gal-sec__t">{s.name ?? "Más fotos y videos"}</h2>
                {s.items[0]?.folderUrl ? <LinkButton href={s.items[0].folderUrl} target="_blank" rel="noopener noreferrer" variant="ghost" icon="arrow">Ver álbum completo<span className="sr-only"> de {s.name ?? "más fotos y videos"} (se abre en Google Drive, en otra pestaña)</span></LinkButton> : null}
              </div>
            ) : null}
            <GalleryGrid items={s.items} label={s.name ? `Fotos y videos de ${s.name}` : "Fotos y videos de las noches"} className="pin--page" />
          </section>
        ))
      )}
    </div>
  );
}
