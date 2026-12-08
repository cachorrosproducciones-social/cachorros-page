/**
 * Preparación EN EL NAVEGADOR de lo que se sube a la galería (sin dependencias):
 *  - Fotos: se achican a 2000 px del lado mayor y se vuelven a codificar en JPEG. Pesan menos (menos transferencia) y se
 *    pierden los datos EXIF (por ejemplo la ubicación GPS del teléfono). La orientación de la cámara se respeta.
 *  - Videos: MP4 o WebM que este navegador pueda reproducir. Se leen las medidas y se saca un cuadro fijo (JPEG) para la grilla.
 * El servidor vuelve a comprobar el contenido real: esto es comodidad, no seguridad.
 */
import { GALLERY_LIMITS, type GalleryKind } from "./gallery-shared";

export interface PreparedMedia {
  kind: GalleryKind;
  file: Blob;
  mime: string;
  width: number;
  height: number;
  poster: Blob | null;
}

export class MediaError extends Error {}

const VIDEO_MIME: Record<string, string> = { mp4: "video/mp4", m4v: "video/mp4", webm: "video/webm" };

function toBlob(canvas: HTMLCanvasElement, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new MediaError("No pudimos procesar la imagen."))), "image/jpeg", quality));
}

function fit(w: number, h: number, max: number) {
  const k = Math.min(1, max / Math.max(w, h));
  return { w: Math.max(1, Math.round(w * k)), h: Math.max(1, Math.round(h * k)) };
}

async function prepareImage(file: File): Promise<PreparedMedia> {
  let bmp: ImageBitmap;
  try { bmp = await createImageBitmap(file); } catch {
    throw new MediaError(/heic|heif/i.test(file.type + file.name) ? "Las fotos HEIC del iPhone no se pueden usar en la web. Exportala como JPG (en el iPhone: Ajustes › Cámara › Formatos › Más compatible)." : "No pudimos abrir esa imagen. Subí un JPG, PNG o WebP.");
  }
  const { w, h } = fit(bmp.width, bmp.height, GALLERY_LIMITS.imageLongEdge);
  const canvas = document.createElement("canvas");
  canvas.width = w; canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new MediaError("No pudimos procesar la imagen.");
  ctx.drawImage(bmp, 0, 0, w, h);
  bmp.close();
  let blob = await toBlob(canvas, 0.85);
  if (blob.size > GALLERY_LIMITS.imageBytes) blob = await toBlob(canvas, 0.7);
  if (blob.size > GALLERY_LIMITS.imageBytes) throw new MediaError("La imagen sigue pesando más de 5 MB. Probá con una más chica.");
  return { kind: "image", file: blob, mime: "image/jpeg", width: w, height: h, poster: null };
}

function videoMime(file: File): string | null {
  if (file.type === "video/mp4" || file.type === "video/webm") return file.type;
  const ext = /\.([a-z0-9]+)$/i.exec(file.name)?.[1]?.toLowerCase() ?? "";
  return VIDEO_MIME[ext] ?? null;
}

async function prepareVideo(file: File): Promise<PreparedMedia> {
  const mime = videoMime(file);
  if (!mime) throw new MediaError("Ese formato de video no sirve. Subí un MP4 o un WebM (los MOV del iPhone: exportalos como MP4).");
  if (file.size > GALLERY_LIMITS.videoBytes) throw new MediaError("El video pesa más de 50 MB. Recortalo o exportalo a 720p.");
  const url = URL.createObjectURL(file);
  const video = document.createElement("video");
  video.muted = true; video.playsInline = true; video.preload = "auto"; video.src = url;
  try {
    await new Promise<void>((resolve, reject) => {
      video.onloadeddata = () => resolve();
      video.onerror = () => reject(new MediaError("Este navegador no puede reproducir ese video (suele pasar con videos HEVC del iPhone). Exportalo como MP4 (H.264)."));
    });
    if (!video.videoWidth || !video.videoHeight) throw new MediaError("No pudimos leer las medidas del video.");
    if (Number.isFinite(video.duration) && video.duration > GALLERY_LIMITS.videoSeconds) throw new MediaError(`El video dura más de ${GALLERY_LIMITS.videoSeconds} segundos. Recortalo: en la galería se ven fragmentos cortos.`);
    // Cuadro fijo: medio segundo adentro (el primer cuadro suele ser negro).
    await new Promise<void>((resolve) => {
      video.onseeked = () => resolve();
      video.currentTime = Math.min(0.5, (video.duration || 1) / 2);
    });
    const { w, h } = fit(video.videoWidth, video.videoHeight, 1280);
    const canvas = document.createElement("canvas");
    canvas.width = w; canvas.height = h;
    canvas.getContext("2d")?.drawImage(video, 0, 0, w, h);
    const poster = await toBlob(canvas, 0.8);
    return { kind: "video", file, mime, width: video.videoWidth, height: video.videoHeight, poster };
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function prepareMedia(file: File): Promise<PreparedMedia> {
  const isVideo = file.type.startsWith("video/") || /\.(mp4|m4v|webm|mov)$/i.test(file.name);
  return isVideo ? prepareVideo(file) : prepareImage(file);
}
