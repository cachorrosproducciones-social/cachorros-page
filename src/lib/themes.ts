/**
 * Temas de la web por temática. Cada uno cambia SOLO el acento (botones de compra, próxima fecha, sello de fecha);
 * el fondo y el texto siguen siendo el sistema blanco y negro. Los valores se repiten en `globals.css` ([data-theme="…"]);
 * una prueba unitaria comprueba que ambos coincidan y que todos cumplan contraste AA sobre el fondo y con tinta encima.
 */
export const THEME_IDS = ["brasa", "bachata", "fusion", "dorado", "clasico"] as const;
export type ThemeId = (typeof THEME_IDS)[number];

export interface ThemeDef {
  id: ThemeId;
  label: string;
  description: string;
  hot: string; // fondo de botones y sellos (la tinta #0a0a0a va encima)
  hotHi: string; // texto de acento sobre fondo oscuro y estado «hover»
}

export const THEMES: Record<ThemeId, ThemeDef> = {
  brasa: { id: "brasa", label: "Brasa", description: "Salsa de noche: naranja fuego. Es el tema base.", hot: "#ff5b2e", hotHi: "#ff7a52" },
  bachata: { id: "bachata", label: "Bachata", description: "Bachata sensual: rosa intenso.", hot: "#ff4d94", hotHi: "#ff78ad" },
  fusion: { id: "fusion", label: "Fusión", description: "Noches especiales: violeta eléctrico.", hot: "#9b7bff", hotHi: "#b69dff" },
  dorado: { id: "dorado", label: "Dorado", description: "Fin de año y celebraciones: dorado.", hot: "#ffc233", hotHi: "#ffd466" },
  clasico: { id: "clasico", label: "Clásico", description: "La identidad original: solo blanco y negro.", hot: "#f4f4f4", hotHi: "#ffffff" },
};

export const DEFAULT_THEME: ThemeId = "brasa";
export const isThemeId = (v: unknown): v is ThemeId => typeof v === "string" && (THEME_IDS as readonly string[]).includes(v);

/** Luminancia relativa y contraste WCAG entre dos colores #rrggbb. */
const lum = (hex: string) => {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0]! + 0.7152 * c[1]! + 0.0722 * c[2]!;
};
export const contrast = (a: string, b: string) => {
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi! + 0.05) / (lo! + 0.05);
};
