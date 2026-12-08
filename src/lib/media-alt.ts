/**
 * Descripción (texto alternativo) de las fotos de la portada: es OPCIONAL para quien administra. La base exige un texto
 * (3 a 160 caracteres), así que si queda vacía se guarda esta genérica. En el panel se muestra como «sin descripción».
 */
export const DEFAULT_SLIDE_ALT = "Foto de la portada de Cachorros Producciones";

/** El texto a guardar: lo escrito (recortado) o, si está vacío, la descripción genérica. */
export const slideAltOrDefault = (alt: string | null | undefined) => (alt ?? "").trim() || DEFAULT_SLIDE_ALT;

/** Lo que se muestra en el campo al editar: vacío si es la genérica. */
export const editableSlideAlt = (alt: string) => (alt === DEFAULT_SLIDE_ALT ? "" : alt);
