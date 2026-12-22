import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { Suspense, type ReactNode } from "react";
import { NavFeedback } from "@/components/nav-feedback";
import type { CSSProperties } from "react";
import { getSiteSettings } from "@/lib/site-settings";
import { deriveAccent } from "@/lib/themes";
import "./globals.css";

// Titulares: Jost 900 (geométrica). Interfaz y formularios: Atkinson Hyperlegible Next. Ambas SIL OFL, autoalojadas.
const jost = localFont({ src: "./fonts/jost-latin-wght-normal.woff2", variable: "--font-jost", weight: "100 900", display: "swap" });
const atkinson = localFont({ src: "./fonts/atkinson-hyperlegible-next-latin-wght-normal.woff2", variable: "--font-atkinson", weight: "200 800", display: "swap" });

export const metadata: Metadata = {
  title: { default: "Cachorros Producciones", template: "%s · Cachorros Producciones" },
  description: "Salsa y bachata para encontrarnos en la pista. Agenda, entradas y galería de Cachorros Producciones, Córdoba.",
  robots: { index: false, follow: false }, // Base local con datos de demostración: nada se indexa hasta publicar (F07).
};

export const viewport: Viewport = { themeColor: "#0a0a0a", colorScheme: "dark" };

// El color de acento lo elige el administrador: se lee en cada pedido (caché corta con invalidación al guardar).
export const dynamic = "force-dynamic";

export default async function RootLayout({ children }: { children: ReactNode }) {
  const settings = await getSiteSettings();
  const accent = deriveAccent(settings.accentColor, settings.accentOpacity);
  const style = { "--hot": accent.hot, "--hot-hi": accent.hotHi } as CSSProperties;
  return (
    <html lang="es-AR" style={style} className={`${jost.variable} ${atkinson.variable}`}>
      <body>
        <a href="#contenido" className="skip">Ir al contenido</a>
        <Suspense fallback={null}><NavFeedback /></Suspense>
        {children}
      </body>
    </html>
  );
}
