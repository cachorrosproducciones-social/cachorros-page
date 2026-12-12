/**
 * Color de acento del sitio. El administrador lo elige con un selector libre (color, tono, saturación, luminosidad y
 * transparencia); cambia SOLO el acento (botones de compra, próxima fecha, sello de fecha). El fondo y el texto siguen
 * siendo el sistema blanco y negro. El acento base de la marca (`DEFAULT_ACCENT`) coincide con `--hot` de `:root` en `globals.css`.
 *
 * Accesibilidad: un color solo se acepta si, ya mezclado con su transparencia sobre el fondo, la tinta del botón (#0a0a0a)
 * se lee con contraste AA (≥ 4,5:1). El tono de resalte para textos (`hotHi`) se aclara solo hasta cumplir AA sobre fondo y tarjeta.
 */
export const DEFAULT_ACCENT = "#ff5b2e";
export const DEFAULT_OPACITY = 100;
export const MIN_OPACITY = 40;

const BG = "#0a0a0a"; // fondo y tinta del sitio
const CARD = "#141414";
export const MIN_CONTRAST = 4.5;

export const isHexColor = (v: unknown): v is string => typeof v === "string" && /^#[0-9a-f]{6}$/.test(v);
export const isOpacity = (v: unknown): v is number => typeof v === "number" && Number.isInteger(v) && v >= MIN_OPACITY && v <= 100;

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as [number, number, number];
const toHex = (c: number[]) => "#" + c.map((v) => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, "0")).join("");

/** #rrggbb → [tono 0–360, saturación 0–100, luminosidad 0–100]. */
export function hexToHsl(hex: string): [number, number, number] {
  const [r, g, b] = rgb(hex).map((v) => v / 255) as [number, number, number];
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min, l = (max + min) / 2;
  const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
  let h = 0;
  if (d !== 0) h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [Math.round(((h * 60) + 360) % 360), Math.round(s * 100), Math.round(l * 100)];
}

export function hslToHex(h: number, s: number, l: number): string {
  const S = s / 100, L = l / 100, k = (n: number) => (n + h / 30) % 12, a = S * Math.min(L, 1 - L);
  const f = (n: number) => L - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return toHex([f(0) * 255, f(8) * 255, f(4) * 255]);
}

const lum = (hex: string) => {
  const c = rgb(hex).map((v) => v / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0]! + 0.7152 * c[1]! + 0.0722 * c[2]!;
};
/** Contraste WCAG entre dos colores #rrggbb. */
export const contrast = (a: string, b: string) => {
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi! + 0.05) / (lo! + 0.05);
};

/** El color tal como se ve sobre el fondo del sitio cuando tiene transparencia (opacity 40–100). */
export function blendOnBg(hex: string, opacity: number): string {
  const a = opacity / 100, bg = rgb(BG);
  return toHex(rgb(hex).map((v, i) => v * a + bg[i]! * (1 - a)));
}

export interface Accent { hot: string; hotHi: string; effective: string; contrast: number; ok: boolean }

/** Deriva los dos tokens del acento y comprueba el contraste de la tinta sobre el botón. `hot` puede llevar transparencia; `hotHi` (texto) es opaco. */
export function deriveAccent(hex: string, opacity: number): Accent {
  const effective = blendOnBg(hex, opacity);
  const ratio = contrast(BG, effective);
  const [h, s, l0] = hexToHsl(hex);
  let l = Math.max(l0, 50), hi = hslToHex(h, s, l);
  while (l < 98 && (contrast(hi, CARD) < MIN_CONTRAST || lum(hi) < lum(effective))) { l += 2; hi = hslToHex(h, s, l); }
  const hot = opacity >= 100 ? hex : `color-mix(in srgb, ${hex} ${opacity}%, transparent)`;
  return { hot, hotHi: hi, effective, contrast: ratio, ok: ratio >= MIN_CONTRAST };
}
