import type { Metadata } from "next";
import { GalleryGrid } from "@/components/gallery-grid";
import { listGallery } from "@/lib/catalog";
import { eventLong } from "@/lib/format";
import { coversAsGallery, listGalleryItems } from "@/lib/gallery";

export const metadata: Metadata = { title: "Galería" };
export const dynamic = "force-dynamic";

export default async function GalleryPage() {
  const [editions, pieces] = await Promise.all([listGallery(), listGalleryItems()]);
  // Sin fotos ni videos cargados todavía, la galería se arma con la foto de cada edición.
  const items = pieces.length ? pieces : coversAsGallery(editions);
  return (
    <div className="page">
      <h1 className="display d-l">Galería</h1>
      <p className="lead">Las noches que ya bailamos, siete años de salsa y bachata.</p>
      {items.length === 0 ? (
        <p className="mute">Todavía no hay fotos ni videos en la galería.</p>
      ) : (
        <GalleryGrid items={items} label="Fotos y videos de las noches" className="pin--page" />
      )}
      {editions.length ? (
        <section className="stack" aria-labelledby="t-ediciones">
          <h2 id="t-ediciones" className="h-ui">Ediciones anteriores</h2>
          <dl className="facts" style={{ margin: 0 }}>
            {editions.map((e) => (
              <div key={e.slug}><dt>{e.title}</dt><dd>{eventLong(e.startsAt)} · {e.venue}, {e.city}</dd></div>
            ))}
          </dl>
        </section>
      ) : null}
    </div>
  );
}
