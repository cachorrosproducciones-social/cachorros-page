// Exporta capturas del prototipo a design/screenshots/. Uso: npm run design:screens
import { chromium } from "@playwright/test";
import { mkdir } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import path from "node:path";

const root = path.resolve(import.meta.dirname);
const out = path.join(root, "screenshots");
await mkdir(out, { recursive: true });
const url = pathToFileURL(path.join(root, "prototype", "index.html")).href;

const browser = await chromium.launch();
// Movimiento reducido: capturas estables (sin entradas ni cinta en movimiento).
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, reducedMotion: "reduce" });
const page = await ctx.newPage();
const problems = [];
page.on("console", (m) => m.type() === "error" && problems.push(`console: ${m.text()}`));
page.on("requestfailed", (r) => problems.push(`requestfailed: ${r.url()}`));
await page.goto(url);
await page.evaluate(() => document.fonts.ready);

const shots = {
  "movil-01-portada": "#m-portada .phone", "movil-02-agenda": "#m-agenda .phone", "movil-03-ficha": "#m-ficha .phone",
  "movil-04-registro": "#m-registro .phone", "movil-05-checkout": "#m-checkout .phone", "movil-06-transferencia": "#m-pago .phone",
  "movil-07-estado-pedido": "#m-estado .phone", "movil-08-mis-entradas": "#m-entradas .phone", "movil-09-puerta-escaner": "#m-puerta .phone",
  "movil-10-puerta-valida": "#m-ok .phone", "movil-11-puerta-ya-usado": "#m-usado .phone", "movil-12-arrepentimiento": "#m-arrep .phone",
  "escritorio-01-portada-agenda": "#escritorio .scroller:nth-of-type(1) .desk-frame", "escritorio-02-ficha": "#escritorio .scroller:nth-of-type(2) .desk-frame",
  "escritorio-03-conciliacion": "#d-conc .desk-frame",
  "sistema": "#base", "estados": "#estados", "movimiento": "#movimiento",
};
for (const [name, sel] of Object.entries(shots)) {
  const el = page.locator(sel).first();
  await el.scrollIntoViewIfNeeded();
  await el.screenshot({ path: path.join(out, `${name}.png`) });
  console.log("ok", name);
}
await page.screenshot({ path: path.join(out, "tablero-completo.png"), fullPage: true });

// Vista de teléfono real (375 px y 390 px) de la portada: sin desborde horizontal.
const mobile = await browser.newContext({ viewport: { width: 375, height: 800 }, reducedMotion: "reduce" });
const mp = await mobile.newPage();
await mp.goto(url);
await mp.evaluate(() => document.fonts.ready);
console.log("desborde horizontal a 375 px del tablero (esperado: el tablero es ancho por los marcos de escritorio):",
  await mp.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth));
await browser.close();
if (problems.length) { console.error("PROBLEMAS", problems); process.exitCode = 1; }
