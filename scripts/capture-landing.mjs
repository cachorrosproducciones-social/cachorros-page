// Recorre la portada hasta el final (dispara las animaciones por scroll) y captura. Uso: node scripts/capture-landing.mjs
import { chromium } from "@playwright/test";
const base = process.env.PLAYWRIGHT_BASE_URL ?? "http://127.0.0.1:3000";
const b = await chromium.launch();
for (const [n, vp] of [["escritorio", { width: 1440, height: 900 }], ["movil", { width: 390, height: 844 }]]) {
  const p = await (await b.newContext({ viewport: vp })).newPage();
  await p.goto(base + "/");
  await p.evaluate(() => document.fonts.ready);
  await p.waitForTimeout(1200);
  const h = await p.evaluate(() => document.documentElement.scrollHeight);
  for (let y = 0; y < h; y += 500) { await p.evaluate((y) => scrollTo(0, y), y); await p.waitForTimeout(120); }
  await p.evaluate(() => scrollTo(0, 0)); await p.waitForTimeout(900);
  await p.screenshot({ path: `docs/evidencia/ui/landing-${n}.png`, fullPage: true });
}
await b.close();
