import localFont from "next/font/local";

/**
 * Archivo (Omnibus-Type, SIL OFL 1.1), variable en peso (100–900) y ancho (62–125 %), subconjunto latino de fontsource.
 * Es la voz de la funda del disco en el sitio público: expandida para la tapa y los titulares, condensada para la lista de temas,
 * los créditos y los rótulos. El panel y la puerta siguen con Jost (no cargan esta fuente).
 */
export const archivo = localFont({
  src: "./fonts/archivo-latin-wdth-normal.woff2",
  variable: "--font-archivo",
  weight: "100 900",
  display: "swap",
  declarations: [{ prop: "font-stretch", value: "62% 125%" }],
});
