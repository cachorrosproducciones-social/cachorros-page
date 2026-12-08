/** Constantes de la galería que usan tanto el servidor como el navegador (sin dependencias de servidor). */
export const GALLERY_TAG = "gallery";
export const GALLERY_BUCKET = "gallery";

/** Topes que se le explican a quien sube (el bucket hace cumplir 50 MB). */
export const GALLERY_LIMITS = {
  videoBytes: 50 * 1024 * 1024,
  imageBytes: 5 * 1024 * 1024,
  imageLongEdge: 2000,
  videoSeconds: 60,
} as const;

export type GalleryKind = "image" | "video";
