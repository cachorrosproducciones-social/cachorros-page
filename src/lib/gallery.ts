import { unstable_cache } from "next/cache";
import type { PublicEvent } from "./catalog";
import { createPublicClient } from "./supabase/server";

/**
 * Galería estilo Pinterest: fotos y videos cortos que sube administración (tabla `gallery_items`, bucket público «gallery»).
 * Cada pieza trae su proporción (ancho × alto) para que la grilla reserve el lugar antes de cargar.
 */
import { GALLERY_BUCKET, GALLERY_TAG, type GalleryKind } from "./gallery-shared";
export { GALLERY_BUCKET, GALLERY_LIMITS, GALLERY_TAG, type GalleryKind } from "./gallery-shared";

export interface GalleryItem {
  id: string;
  kind: GalleryKind;
  src: string;
  poster: string | null;
  width: number;
  height: number;
  /** Texto alternativo (fotos) o nombre accesible (videos). Nunca vacío. */
  alt: string;
  /** La edición asociada, solo si es pública. */
  event: { title: string; slug: string; startsAt: string } | null;
}

export function galleryUrl(path: string): string {
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
  return `${base}/storage/v1/object/public/${GALLERY_BUCKET}/${path}`;
}

const GENERIC_ALT = { image: "Foto de una noche de Cachorros", video: "Video de una noche de Cachorros" } as const;

async function readGallery(limit: number): Promise<GalleryItem[]> {
  const db = createPublicClient();
  const { data, error } = await db
    .from("gallery_items")
    .select("id, kind, path, poster_path, width, height, alt, event_id")
    .order("position", { ascending: true })
    .order("created_at", { ascending: true })
    .limit(limit);
  if (error) throw new Error(`No se pudo leer la galería: ${error.message}`);
  const rows = data ?? [];
  const ids = [...new Set(rows.map((r) => r.event_id).filter((x): x is string => !!x))];
  // `agenda` aplica la RLS de eventos: un borrador no aparece y su nombre no se filtra.
  const events = new Map<string, { title: string; slug: string; startsAt: string }>();
  if (ids.length) {
    const { data: ev } = await db.from("agenda").select("id, title, slug, starts_at").in("id", ids);
    for (const e of ev ?? []) if (e.id && e.title && e.slug && e.starts_at) events.set(e.id, { title: e.title, slug: e.slug, startsAt: e.starts_at });
  }
  return rows.map((r) => {
    const kind = r.kind as GalleryKind;
    const event = r.event_id ? events.get(r.event_id) ?? null : null;
    return {
      id: r.id,
      kind,
      src: galleryUrl(r.path),
      poster: r.poster_path ? galleryUrl(r.poster_path) : null,
      width: r.width,
      height: r.height,
      alt: r.alt ?? (event ? `${GENERIC_ALT[kind]}: ${event.title}` : GENERIC_ALT[kind]),
      event,
    };
  });
}

/** Piezas de la galería en el orden que eligió administración (lo nuevo primero). Si la base no responde, la galería queda vacía. */
export const listGalleryItems = unstable_cache(async (limit: number = 120) => readGallery(limit).catch(() => []), ["gallery-items"], { revalidate: 30, tags: [GALLERY_TAG] });

/**
 * Mientras no haya piezas cargadas, la galería se arma con la foto de cada edición finalizada (así la sección nunca queda vacía
 * si hay historia). Proporción 4:5, la de las fotos de evento.
 */
export function coversAsGallery(editions: PublicEvent[]): GalleryItem[] {
  return editions.map((e) => ({
    id: `cover-${e.slug}`,
    kind: "image" as const,
    src: e.photo,
    poster: null,
    width: 4,
    height: 5,
    alt: e.photoAlt || `${GENERIC_ALT.image}: ${e.title}`,
    event: { title: e.title, slug: e.slug, startsAt: e.startsAt },
  }));
}
