/**
 * Mosaico «en filas justificadas»: las piezas de una fila comparten altura y su ancho es proporcional a su forma, así cada una
 * conserva su proporción (verticales siguen verticales, horizontales siguen horizontales) y no se recorta casi nada.
 * Con a lo sumo 7 piezas se prueban todas las formas de partir la lista en filas consecutivas y gana la que deja las alturas más cerca de la deseada.
 */
export const MIN_RATIO = 0.5, MAX_RATIO = 2;
export const clampRatio = (w: number, h: number) => Math.min(MAX_RATIO, Math.max(MIN_RATIO, w > 0 && h > 0 ? w / h : 1));

export interface RowPlan { items: number[]; height: number; stretch: boolean }

/** `width`: ancho disponible; `target`: altura de fila deseada; `gap`: separación; las filas más altas que `maxFactor × target` no se estiran. */
export function planRows(ratios: number[], width: number, target: number, gap: number, maxFactor = 1.3): RowPlan[] {
  const n = ratios.length;
  if (!n) return [];
  let best: number[][] = [], bestCost = Infinity;
  for (let mask = 0; mask < 1 << (n - 1); mask++) {
    const rows: number[][] = [[0]];
    for (let i = 1; i < n; i++) { if (mask & (1 << (i - 1))) rows.push([i]); else rows[rows.length - 1]!.push(i); }
    let cost = 0;
    for (const r of rows) {
      const sum = r.reduce((a, i) => a + ratios[i]!, 0);
      const h = Math.min((width - gap * (r.length - 1)) / sum, target * maxFactor);
      cost += r.length * Math.log(h / target) ** 2;
    }
    cost += rows.length * 0.02; // a igualdad, menos filas
    if (cost < bestCost) { bestCost = cost; best = rows; }
  }
  return best.map((items) => {
    const sum = items.reduce((a, i) => a + ratios[i]!, 0);
    const fit = (width - gap * (items.length - 1)) / sum;
    const cap = target * maxFactor;
    return fit > cap ? { items, height: cap, stretch: false } : { items, height: fit, stretch: true };
  });
}
