/**
 * Validación del comprobante por CONTENIDO, no por nombre ni por el tipo que declara el navegador (OWASP File Upload).
 * Reconoce JPEG, PNG y PDF por su firma y comprueba que el archivo no esté truncado (carga parcial).
 */
export const MAX_PROOF_BYTES = 5 * 1024 * 1024; // 5 MiB (tope inicial propuesto, REQ-04)

export interface ProofKind {
  mime: "image/jpeg" | "image/png" | "application/pdf";
  ext: "jpg" | "png" | "pdf";
}

const startsWith = (b: Uint8Array, sig: number[]) => sig.every((v, i) => b[i] === v);
const endsWith = (b: Uint8Array, sig: number[]) => b.length >= sig.length && sig.every((v, i) => b[b.length - sig.length + i] === v);
const ascii = (b: Uint8Array, from: number, to: number) => String.fromCharCode(...b.subarray(Math.max(0, from), Math.max(0, to)));

export type ProofCheck = { ok: true; kind: ProofKind } | { ok: false; reason: "vacio" | "demasiado_grande" | "tipo_no_permitido" | "incompleto" };

export function checkProof(bytes: Uint8Array): ProofCheck {
  if (bytes.length === 0) return { ok: false, reason: "vacio" };
  if (bytes.length > MAX_PROOF_BYTES) return { ok: false, reason: "demasiado_grande" };

  if (startsWith(bytes, [0xff, 0xd8, 0xff])) {
    // JPEG: termina en EOI (FFD9); algunos escáneres agregan ceros de relleno.
    let end = bytes.length;
    while (end > 2 && bytes[end - 1] === 0) end--;
    return bytes[end - 2] === 0xff && bytes[end - 1] === 0xd9 ? { ok: true, kind: { mime: "image/jpeg", ext: "jpg" } } : { ok: false, reason: "incompleto" };
  }
  if (startsWith(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) {
    // PNG: termina en el fragmento IEND + CRC.
    return endsWith(bytes, [0x49, 0x45, 0x4e, 0x44, 0xae, 0x42, 0x60, 0x82]) ? { ok: true, kind: { mime: "image/png", ext: "png" } } : { ok: false, reason: "incompleto" };
  }
  if (ascii(bytes, 0, 5) === "%PDF-") {
    // PDF: marcador de fin de archivo dentro del último kilobyte.
    return ascii(bytes, bytes.length - 1024, bytes.length).includes("%%EOF") ? { ok: true, kind: { mime: "application/pdf", ext: "pdf" } } : { ok: false, reason: "incompleto" };
  }
  return { ok: false, reason: "tipo_no_permitido" };
}

export const PROOF_ERRORS: Record<Exclude<ProofCheck, { ok: true }>["reason"], string> = {
  vacio: "El archivo está vacío. Elegí otro.",
  demasiado_grande: "El archivo pesa más de 5 MB. Sacale una captura más liviana o comprimilo.",
  tipo_no_permitido: "Ese formato no sirve. Subí una foto JPG o PNG, o un PDF.",
  incompleto: "El archivo parece incompleto o dañado. Volvé a elegirlo y probá de nuevo.",
};

/**
 * Imágenes del sitio (portada, galería, eventos): JPEG, PNG o WebP reconocidos por su firma y completos. Nunca PDF.
 * El tipo y la extensión los decide el servidor a partir del contenido; el nombre original no se usa.
 */
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
export interface ImageKind { mime: "image/jpeg" | "image/png" | "image/webp"; ext: "jpg" | "png" | "webp" }
export type ImageCheck = { ok: true; kind: ImageKind } | { ok: false; reason: "vacio" | "demasiado_grande" | "tipo_no_permitido" | "incompleto" };

export function checkImage(bytes: Uint8Array): ImageCheck {
  if (bytes.length === 0) return { ok: false, reason: "vacio" };
  if (bytes.length > MAX_IMAGE_BYTES) return { ok: false, reason: "demasiado_grande" };
  if (ascii(bytes, 0, 4) === "RIFF" && ascii(bytes, 8, 12) === "WEBP") {
    // WebP: el tamaño declarado en la cabecera RIFF (+8) debe ser el del archivo.
    const declared = (bytes[4]! | (bytes[5]! << 8) | (bytes[6]! << 16) | (bytes[7]! << 24)) >>> 0;
    return declared + 8 === bytes.length ? { ok: true, kind: { mime: "image/webp", ext: "webp" } } : { ok: false, reason: "incompleto" };
  }
  const p = checkProof(bytes);
  if (p.ok && p.kind.mime !== "application/pdf") return { ok: true, kind: p.kind as ImageKind };
  if (p.ok) return { ok: false, reason: "tipo_no_permitido" };
  return p.reason === "tipo_no_permitido" ? { ok: false, reason: "tipo_no_permitido" } : { ok: false, reason: p.reason };
}

export const IMAGE_ERRORS: Record<Exclude<ImageCheck, { ok: true }>["reason"], string> = {
  vacio: "El archivo está vacío. Elegí otro.",
  demasiado_grande: "La imagen pesa más de 5 MB. Comprimila o achicala antes de subirla.",
  tipo_no_permitido: "Ese formato no sirve. Subí una imagen JPG, PNG o WebP.",
  incompleto: "La imagen parece incompleta o dañada. Volvé a exportarla y probá de nuevo.",
};

/**
 * Videos de la galería: MP4 o WebM reconocidos por los primeros bytes (nunca por el nombre ni el tipo declarado).
 * MP4: caja «ftyp» en la posición 4. WebM: cabecera EBML 1A 45 DF A3. Se descartan MOV de iPhone (marca «qt  »): suelen ser HEVC
 * y no se reproducen en Chrome para Windows ni Android.
 */
export interface VideoKind { mime: "video/mp4" | "video/webm"; ext: "mp4" | "webm" }
export function checkVideoHead(head: Uint8Array): VideoKind | null {
  if (head.length < 12) return null;
  if (startsWith(head, [0x1a, 0x45, 0xdf, 0xa3])) return { mime: "video/webm", ext: "webm" };
  if (ascii(head, 4, 8) === "ftyp" && ascii(head, 8, 12) !== "qt  ") return { mime: "video/mp4", ext: "mp4" };
  return null;
}
