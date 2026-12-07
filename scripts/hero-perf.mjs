#!/usr/bin/env node
// Rendimiento de la portada: cuánto trabajo de render (estilo, layout, pintura, raster, composición) cuesta cada segundo.
// Traza de Chromium en dos fases: 5 s con el héroe en pantalla y 4 s desplazando la página. Sirve para comparar antes/después.
// Uso: PLAYWRIGHT_BASE_URL=http://127.0.0.1:3000 node scripts/hero-perf.mjs
import { chromium } from "@playwright/test";

const base = process.env.PLAYWRIGHT_BASE_URL ?? "http://127.0.0.1:3000";
const GROUPS = {
  estilo: ["UpdateLayoutTree", "RecalculateStyles"],
  layout: ["Layout"],
  pintura: ["Paint", "PaintImage", "Decode Image", "ImageDecodeTask"],
  raster: ["RasterTask", "GPUTask"],
  composicion: ["UpdateLayer", "UpdateLayerTree", "Layerize", "PrePaint", "Commit", "CompositeLayers"],
};
const browser = await chromium.launch();
for (const [name, viewport] of [["escritorio", { width: 1440, height: 900 }], ["móvil", { width: 390, height: 844 }]]) {
  const page = await browser.newPage({ viewport, deviceScaleFactor: name === "móvil" ? 2 : 1 });
  await page.goto(base + "/", { waitUntil: "networkidle" });
  await page.waitForTimeout(3500); // loader de marca
  for (const [phase, ms, scroll] of [["héroe quieto", 5000, false], ["desplazando", 4000, true]]) {
    if (scroll) await page.evaluate(() => window.scrollTo(0, 0));
    await browser.startTracing(page, { categories: ["devtools.timeline", "disabled-by-default-devtools.timeline", "cc", "gpu"] });
    await page.evaluate(async ({ ms, scroll }) => {
      const end = performance.now() + ms;
      await new Promise((done) => { const tick = (t) => { if (scroll) window.scrollBy(0, 12); if (t < end) requestAnimationFrame(tick); else done(); }; requestAnimationFrame(tick); });
    }, { ms, scroll });
    const trace = JSON.parse((await browser.stopTracing()).toString());
    const sums = Object.fromEntries(Object.keys(GROUPS).map((k) => [k, 0]));
    for (const e of trace.traceEvents) {
      if (e.ph !== "X" || !e.dur) continue;
      for (const [k, names] of Object.entries(GROUPS)) if (names.includes(e.name)) sums[k] += e.dur / 1000;
    }
    const perSec = Object.entries(sums).map(([k, v]) => `${k} ${(v / (ms / 1000)).toFixed(0)}`).join(" · ");
    const total = Object.values(sums).reduce((a, b) => a + b, 0) / (ms / 1000);
    console.log(`${name.padEnd(10)} ${phase.padEnd(13)} ms de render por segundo: ${total.toFixed(0).padStart(4)}  (${perSec})`);
  }
  await page.close();
}
await browser.close();
