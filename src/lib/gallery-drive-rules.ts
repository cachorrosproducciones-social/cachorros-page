/**
 * Reglas puras de la galería que se lee desde Google Drive (sin servidor ni red): se prueban solas y las usan el lector y la ruta de medios.
 * Estructura esperada en Drive: una carpeta raíz pública («Galeria») con una subcarpeta por evento. Cada subcarpeta aporta sus piezas
 * más recientes; la raíz también aporta las que estén sueltas.
 */
export const PER_FOLDER = 12;          // piezas que muestra la web por carpeta (las más nuevas)
export const MAX_FOLDERS = 40;         // subcarpetas leídas (las más nuevas)
export const MAX_TOTAL = 120;          // tope de la galería completa
export const PREVIEW_SECONDS = 10;     // los videos se ven solo este tramo; completos, en Drive
export const RANGE_CAP = 6 * 1024 * 1024; // lo máximo que se baja de un video por pedido

export interface DriveFile {
  id: string; name: string; mimeType: string; createdTime?: string; modifiedTime?: string;
  imageMediaMetadata?: { width?: number; height?: number; rotation?: number };
  videoMediaMetadata?: { width?: number; height?: number };
}
export interface DriveFolder { id: string; name: string; createdTime?: string }
export interface EventRef { title: string; slug: string; startsAt: string }

export const FOLDER_MIME = "application/vnd.google-apps.folder";
const IMAGE_MIME = /^image\/(jpeg|png|webp|heic|heif)$/;

export const kindOf = (mime: string): "image" | "video" | null => (IMAGE_MIME.test(mime) ? "image" : mime.startsWith("video/") ? "video" : null);

/** Minúsculas, sin tildes ni signos: para comparar el nombre de una carpeta con el de un evento. */
export const norm = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

/** El evento al que pertenece una carpeta: el nombre de la carpeta contiene el título (o el slug) del evento. Gana el título más largo. */
export function matchEvent(folderName: string, events: EventRef[]): EventRef | null {
  const n = ` ${norm(folderName)} `;
  let best: EventRef | null = null, bestLen = 0;
  for (const e of events) {
    for (const key of [norm(e.title), norm(e.slug)]) {
      if (key.length >= 3 && n.includes(` ${key} `) && key.length > bestLen) { best = e; bestLen = key.length; }
    }
  }
  return best;
}

/** Proporción de la pieza: Drive informa el giro de la foto (cuartos de vuelta); si es impar se intercambian ancho y alto. */
export function dimsOf(f: DriveFile): { width: number; height: number } {
  const m = kindOf(f.mimeType) === "video" ? f.videoMediaMetadata : f.imageMediaMetadata;
  const w = Number(m?.width), h = Number(m?.height);
  if (!(w > 0 && h > 0)) return { width: 4, height: 5 };
  return (f.imageMediaMetadata?.rotation ?? 0) % 2 === 1 ? { width: h, height: w } : { width: w, height: h };
}

export interface Group<F = DriveFile> { folder: DriveFolder | null; event: EventRef | null; files: F[] }

/** Orden de las carpetas: primero las de eventos (el más reciente arriba), luego las demás por fecha de creación, y al final lo suelto en la raíz. */
export function orderGroups<F>(groups: Group<F>[]): Group<F>[] {
  const rank = (g: Group<F>) => (g.folder === null ? 2 : g.event ? 0 : 1);
  const when = (g: Group<F>) => Date.parse(g.event?.startsAt ?? g.folder?.createdTime ?? "") || 0;
  return [...groups].sort((a, b) => rank(a) - rank(b) || when(b) - when(a));
}

/** Pedido de bytes que se le hace a Drive: nunca más de RANGE_CAP, aunque el navegador pida el video entero. */
export function capRange(header: string | null, cap = RANGE_CAP): string {
  const m = /^bytes=(\d*)-(\d*)$/.exec((header ?? "").trim());
  if (!m || (m[1] === "" && m[2] === "")) return `bytes=0-${cap - 1}`;
  if (m[1] === "") return `bytes=-${Math.min(Number(m[2]), cap)}`; // los últimos N bytes
  const start = Number(m[1]);
  const end = m[2] === "" ? start + cap - 1 : Math.min(Number(m[2]), start + cap - 1);
  return `bytes=${start}-${Math.max(start, end)}`;
}

/** Enlace de la miniatura de Drive con el ancho que se pide (el original trae un tamaño chico fijo al final). */
export const thumbAt = (link: string, width: number) => link.replace(/=[sw]\d+(-[a-z]+)*$/, `=w${width}`);
