/** Todas las listas del panel muestran 15 filas por página y piden al servidor solo esa página (límite y desplazamiento en la consulta). */
export const PAGE_SIZE = 15;

export const pageFrom = (raw: string | undefined) => Math.max(1, Number.parseInt(raw ?? "1", 10) || 1);
/** Rango [desde, hasta] (inclusive) de Supabase `.range()` para una página. */
export const rangeOf = (page: number) => [(page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1] as const;
