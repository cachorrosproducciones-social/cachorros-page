#!/usr/bin/env node
// Peso transferido por página (caché vacía), para el presupuesto de ancho de banda. Uso: npm run weight:pages
import { chromium } from "@playwright/test";
import { mkdirSync, writeFileSync } from "node:fs";

const base = process.env.PLAYWRIGHT_BASE_URL ?? "http://127.0.0.1:3000";
const routes = ["/", "/eventos", "/eventos/noche-de-salsa-y-bachata", "/galeria", "/registro", "/ingresar"];
const browser = await chromium.launch();
const rows = [];
for (const [vp, size] of [["móvil", { width: 390, height: 844 }], ["escritorio", { width: 1440, height: 900 }]]) {
  for (const route of routes) {
    const ctx = await browser.newContext({ viewport: size, reducedMotion: "reduce" });
    const page = await ctx.newPage();
    const kinds = { html: 0, js: 0, css: 0, img: 0, font: 0, otro: 0 };
    let requests = 0;
    page.on("response", async (r) => {
      try {
        const body = await r.body();
        const t = r.request().resourceType();
        const k = t === "document" ? "html" : t === "script" ? "js" : t === "stylesheet" ? "css" : t === "image" ? "img" : t === "font" ? "font" : "otro";
        kinds[k] += body.length; requests++;
      } catch { /* redirecciones sin cuerpo */ }
    });
    await page.goto(base + route, { waitUntil: "networkidle" });
    // Recorre la página para cargar las imágenes perezosas (así es como las ve una persona).
    const h = await page.evaluate(() => document.documentElement.scrollHeight);
    for (let y = 0; y < h; y += 600) { await page.evaluate((v) => scrollTo(0, v), y); await page.waitForTimeout(80); }
    await page.waitForLoadState("networkidle");
    const total = Object.values(kinds).reduce((a, b) => a + b, 0);
    rows.push({ vp, route, requests, ...kinds, total });
    await ctx.close();
  }
}
await browser.close();
const kb = (n) => `${(n / 1024).toFixed(0)} KB`;
const md = ["| Vista | Página | Pedidos | HTML | JS | CSS | Imágenes | Fuentes | Total (sin comprimir) |", "|---|---|---|---|---|---|---|---|---|",
  ...rows.map((r) => `| ${r.vp} | ${r.route} | ${r.requests} | ${kb(r.html)} | ${kb(r.js)} | ${kb(r.css)} | ${kb(r.img)} | ${kb(r.font)} | **${kb(r.total)}** |`)].join("\n");
mkdirSync("docs/evidencia", { recursive: true });
writeFileSync("docs/evidencia/F06-peso-de-paginas.md", `# Peso de páginas (caché vacía, ${new Date().toISOString().slice(0, 10)})\n\nCuerpos tal como llegan al navegador desde el servidor local (sin compresión de plataforma; con gzip/brotli en producción el HTML, JS y CSS bajan bastante). Las imágenes ya están recomprimidas.\n\n${md}\n`);
console.log(md);
