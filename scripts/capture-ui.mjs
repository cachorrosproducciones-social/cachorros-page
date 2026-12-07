// Captura la interfaz real (contenedor en :3000) a docs/evidencia/ui/. Uso: npm run dev:users && npm run ui:screens
// Las pantallas privadas usan las cuentas sintéticas de `npm run dev:users` (solo local).
import { chromium } from "@playwright/test";
import { mkdir } from "node:fs/promises";

const base = process.env.PLAYWRIGHT_BASE_URL ?? "http://127.0.0.1:3000";
const out = "docs/evidencia/ui";
await mkdir(out, { recursive: true });
const PASSWORD = "Local-Demo-2026!";

const publicRoutes = { portada: "/", agenda: "/eventos", ficha: "/eventos/noche-de-salsa-y-bachata", galeria: "/galeria", registro: "/registro", ingresar: "/ingresar" };
const privateRoutes = { cuenta: "/cuenta", compra: "/comprar/noche-de-salsa-y-bachata", entradas: "/cuenta/entradas", produccion: "/admin", eventosAdmin: "/admin/eventos", nuevoEvento: "/admin/eventos/nuevo", puerta: "/puerta/noche-de-salsa-y-bachata" };

const b = await chromium.launch();
for (const [vp, size] of [["movil", { width: 390, height: 844 }], ["escritorio", { width: 1280, height: 800 }]]) {
  const ctx = await b.newContext({ viewport: size, reducedMotion: "reduce" });
  const p = await ctx.newPage();
  const shot = async (name, route) => {
    await p.goto(base + route);
    await p.evaluate(() => document.fonts.ready);
    await p.screenshot({ path: `${out}/${vp}-${name}.png`, fullPage: true });
  };
  for (const [n, r] of Object.entries(publicRoutes)) await shot(n, r);
  await p.goto(base + "/ingresar");
  await p.getByLabel("Correo electrónico").fill("admin@cachorros.test");
  await p.getByLabel("Contraseña").fill(PASSWORD);
  await p.getByRole("button", { name: "Ingresar" }).click();
  await p.waitForURL((u) => !u.pathname.startsWith("/ingresar"));
  for (const [n, r] of Object.entries(privateRoutes)) await shot(n, r);
  await ctx.close();
}
await b.close();
console.log("ok");
