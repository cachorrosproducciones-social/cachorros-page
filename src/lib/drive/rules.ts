/** Reglas puras de Drive, compartidas por el navegador y el servidor. */
export const ROOT_FOLDER_NAME = "Cachorros Producciones";
export const FOLDER_MIME = "application/vnd.google-apps.folder";
export const MAX_UPLOAD_BYTES = 5 * 1024 ** 3; // 5 GiB por archivo
export const CHUNK_BYTES = 8 * 1024 * 1024; // múltiplo de 256 KiB, como exige la carga reanudable
export const UPLOAD_MIME = ["image/jpeg", "image/png", "image/webp", "image/heic", "video/mp4", "video/quicktime", "video/webm"] as const;

export const isDriveId = (v: unknown): v is string => typeof v === "string" && /^[A-Za-z0-9_-]{10,128}$/.test(v);

/** Nombre de carpeta o archivo: sin caracteres de control ni barras, entre 1 y 120. */
export function cleanName(v: unknown): string | null {
  if (typeof v !== "string") return null;
  const n = v.trim();
  return n.length >= 1 && n.length <= 120 && !/[\u0000-\u001f\u007f/\\]/.test(n) ? n : null;
}

export type UploadCheck = { ok: true; name: string; mimeType: string; size: number } | { ok: false; error: string };

export function checkUpload(input: { name?: unknown; mimeType?: unknown; size?: unknown }): UploadCheck {
  const name = cleanName(input.name);
  if (!name) return { ok: false, error: "El nombre del archivo no es válido (hasta 120 caracteres, sin barras)." };
  const mimeType = String(input.mimeType);
  if (!(UPLOAD_MIME as readonly string[]).includes(mimeType)) return { ok: false, error: "Solo se suben fotos (JPG, PNG, WebP, HEIC) y videos (MP4, MOV, WebM)." };
  const size = Number(input.size);
  if (!Number.isSafeInteger(size) || size <= 0) return { ok: false, error: "El archivo está vacío." };
  if (size > MAX_UPLOAD_BYTES) return { ok: false, error: "El archivo supera los 5 GB." };
  return { ok: true, name, mimeType, size };
}
