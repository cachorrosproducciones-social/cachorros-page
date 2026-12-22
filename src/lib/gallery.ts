import type { PublicEvent } from "./catalog";
import type { GalleryKind } from "./gallery-shared";
export { GALLERY_TAG, type GalleryKind } from "./gallery-shared";

/**
 * Galería estilo Pinterest: fotos y videos cortos que se leen de una carpeta pública de Google Drive (ver `gallery-drive.ts`).
 * Cada pieza trae su proporción (ancho × alto) para que la grilla reserve el lugar antes de cargar.
 */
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
  /** Nombre de la carpeta de Drive de la que sale la pieza (null: suelta en la carpeta principal o portada de reemplazo). */
  folder?: string | null;
  /** Archivo de Drive del que sale la pieza (no existe en las portadas de reemplazo). */
  driveId?: string;
  /** Carpeta de Drive con el álbum completo (la raíz, si la pieza está suelta). */
  folderUrl?: string;
  /** Dónde ver el archivo completo en Drive. */
  fullUrl?: string;
}

const GENERIC_ALT = { image: "Foto de una noche de Cachorros", video: "Video de una noche de Cachorros" } as const;

/** Piezas de la galería: las más nuevas de cada carpeta de Drive. Si Drive no responde o no está configurado, queda vacía. */
export async function listGalleryItems(limit: number = 120): Promise<GalleryItem[]> {
  try {
    const { readDriveGalleryCached } = await import("./gallery-drive");
    return (await readDriveGalleryCached()).items.slice(0, limit);
  } catch { return []; }
}

/** La pieza de Drive con ese id, solo si está en la galería (la ruta de medios no entrega ningún otro archivo). */
export async function findDriveItem(id: string): Promise<GalleryItem | null> {
  try {
    const { readDriveGalleryCached } = await import("./gallery-drive");
    return (await readDriveGalleryCached()).items.find((i) => i.driveId === id) ?? null;
  } catch { return null; }
}

/**
 * Mientras no haya piezas cargadas, la galería se arma con la foto de cada edición finalizada (así la sección nunca queda vacía
 * si hay historia). Proporción 4:5, la de las fotos de evento.
 */
export function coversAsGallery(editions: PublicEvent[]): GalleryItem[] {
  return editions.flatMap((e) => (e.photo ? [{
    id: `cover-${e.slug}`,
    kind: "image" as const,
    src: e.photo,
    poster: null,
    width: 4,
    height: 5,
    alt: e.photoAlt || `${GENERIC_ALT.image}: ${e.title}`,
    event: { title: e.title, slug: e.slug, startsAt: e.startsAt },
  }] : []));
}
