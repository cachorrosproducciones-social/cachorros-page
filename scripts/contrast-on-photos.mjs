#!/usr/bin/env node
// Contraste de texto sobre FOTOS (lo que axe no puede medir). Para cada texto: se oculta, se captura el fondo real detrás
// de su caja y se calcula la relación de contraste contra el píxel del percentil 95 de luminancia (peor caso razonable).
// Uso: npm run contrast:photos  (contra la app en :3000)
import { chromium } from "@playwright/test";
import { PNG } from "pngjs";
import { mkdirSync, writeFileSync } from "node:fs";

const base = process.env.PLAYWRIGHT_BASE_URL ?? "http://127.0.0.1:3000";
const lin = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
const lum = (r, g, b) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
const ratio = (a, b) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);

// [ruta, selector, descripción, ¿texto grande? (≥24 px o ≥18,66 px en negrita → umbral 3:1)]
const targets = [
  ["/", ".lp-hero h1", "Portada: titular", true],
  ["/", ".lp-hero .lead", "Portada: bajada", false],
  ["/", ".nextbar__title", "Portada: barra de próxima fecha (título)", false],
  ["/", ".finale h2", "Cierre: titular", true],
  ["/", ".finale .lead", "Cierre: bajada", false],
  ["/", ".pin__ev b", "Portada · Así se baila: nombre de la edición", false],
  ["/", ".pin__n", "Portada · Así se baila: número de la pieza", false],
  ["/galeria", ".pin__ev b", "Galería: nombre de la edición", false],
  ["/galeria", ".pin__ev span", "Galería: mes de la edición", false],
];

const browser = await chromium.launch();
const rows = [];
let worst = 99;
for (const [name, vp] of [["escritorio", { width: 1440, height: 900 }], ["móvil", { width: 390, height: 844 }]]) {
  const ctx = await browser.newContext({ viewport: vp, reducedMotion: "reduce" });
  const page = await ctx.newPage();
  for (const [route, sel, label, large] of targets) {
    await page.goto(base + route);
    await page.evaluate(() => document.fonts.ready);
    // La barra inferior y el botón de WhatsApp flotan SOBRE el contenido según el desplazamiento: no son el fondo del texto que se mide.
    await page.addStyleTag({ content: ".wa,.tabbar{display:none!important}" });
    const el = page.locator(sel).first();
    if (!(await el.count())) { rows.push({ name, label, skip: "no existe" }); continue; }
    await el.scrollIntoViewIfNeeded();
    await page.waitForTimeout(900); // fin de fundidos de entrada
    const info = await el.evaluate((e) => { const cs = getComputedStyle(e); const r = e.getBoundingClientRect(); return { color: cs.color, x: r.x, y: r.y, w: r.width, h: r.height }; });
    const m = info.color.match(/[\d.]+/g).map(Number);
    const textL = lum(m[0], m[1], m[2]);
    // Se oculta SOLO el texto (color transparente): el fondo propio del elemento (p. ej. una etiqueta) debe seguir en la captura.
    await el.evaluate((e) => { e.style.color = "transparent"; e.querySelectorAll("*").forEach((c) => { c.style.color = "transparent"; }); });
    // Se descartan 4 px de borde: el borde del propio elemento (chips, etiquetas) no es el fondo del texto.
    const inset = Math.min(4, Math.floor(Math.min(info.w, info.h) / 4));
    const clip = { x: Math.max(0, info.x + inset), y: Math.max(0, info.y + inset), width: Math.max(1, Math.min(info.w - 2 * inset, vp.width - info.x - inset)), height: Math.max(1, Math.min(info.h - 2 * inset, vp.height - info.y - inset)) };
    const png = PNG.sync.read(await page.screenshot({ clip }));
    const L = [];
    for (let i = 0; i < png.data.length; i += 4) L.push(lum(png.data[i], png.data[i + 1], png.data[i + 2]));
    L.sort((a, b) => a - b);
    const p95 = L[Math.min(L.length - 1, Math.floor(L.length * 0.95))], max = L[L.length - 1];
    const need = large ? 3 : 4.5;
    const r95 = ratio(textL, p95), rmax = ratio(textL, max);
    worst = Math.min(worst, r95 - need);
    rows.push({ name, label, r95: r95.toFixed(2), rmax: rmax.toFixed(2), need, ok: r95 >= need });
  }
  await ctx.close();
}
await browser.close();

const md = ["# Contraste de texto sobre fotos", "", `Medido el ${new Date().toISOString().slice(0, 10)} en la app local. Método: con el texto en transparente se captura el fondo real detrás de su caja y se compara el color del texto contra el percentil 95 de luminancia del fondo (peor caso razonable); «máx» es contra el píxel más claro. AA: 4,5:1 texto normal, 3:1 texto grande.`, "", "| Vista | Elemento | p95 | máx | Mínimo | Resultado |", "|---|---|---|---|---|---|",
  ...rows.map((r) => r.skip ? `| ${r.name} | ${r.label} | — | — | — | omitido (${r.skip}) |` : `| ${r.name} | ${r.label} | ${r.r95}:1 | ${r.rmax}:1 | ${r.need}:1 | ${r.ok ? "cumple" : "NO CUMPLE"} |`), ""].join("\n");
mkdirSync("docs/evidencia", { recursive: true });
writeFileSync("docs/evidencia/F06-contraste-sobre-fotos.md", md);
console.log(md);
process.exit(rows.some((r) => r.ok === false) ? 1 : 0);
