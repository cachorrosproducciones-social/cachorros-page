import type { Metadata } from "next";
import Image from "next/image";
import { Reveal } from "@/components/reveal";
import { listGallery } from "@/lib/catalog";
import { eventLong, eventMonthYear } from "@/lib/format";

export const metadata: Metadata = { title: "Galería" };
export const dynamic = "force-dynamic";

export default async function GalleryPage() {
  const gallery = await listGallery();
  return (
    <div className="page">
      <h1 className="display d-l">Galería</h1>
      <p className="lead">Las noches que ya bailamos, siete años de salsa y bachata.</p>
      {gallery.length === 0 ? (
        <p className="mute">Todavía no hay ediciones en la galería.</p>
      ) : (
        <>
          <div className="strip" role="list" aria-label="Noches anteriores" tabIndex={0}>
            {gallery.map((e, i) => (
              <Reveal key={e.slug} inView delay={i * 0.08} className="strip__item">
                <div role="listitem" style={{ position: "relative", minHeight: 320, height: "100%" }}>
                  <Image src={e.photo} alt={e.photoAlt} fill sizes="(min-width:900px) 34vw, 78vw" unoptimized style={{ objectFit: "cover", objectPosition: e.photoPosition }} />
                  <div className="cap">
                    <b className="display d-s">{e.title}</b>
                    <p className="small mute">{eventMonthYear(e.startsAt)} · {e.city}</p>
                  </div>
                </div>
              </Reveal>
            ))}
          </div>
          <dl className="facts" style={{ margin: 0 }}>
            {gallery.map((e) => (
              <div key={e.slug}><dt>{e.title}</dt><dd>{eventLong(e.startsAt)} · {e.venue}, {e.city}</dd></div>
            ))}
          </dl>
        </>
      )}
    </div>
  );
}
