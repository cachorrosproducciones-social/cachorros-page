#!/usr/bin/env node
// Captura las pantallas del panel (/admin) en escritorio y teléfono, con una cuenta de administración TEMPORAL
// (se crea con la clave de servicio local y se borra al terminar; nunca se imprimen credenciales). Solo entorno local.
// Uso: PLAYWRIGHT_BASE_URL=http://127.0.0.1:3000 node scripts/capture-admin.mjs [carpeta]   (por defecto .playwright-admin/)
import { chromium } from "@playwright/test";
import { mkdir } from "node:fs/promises";
import { adminClient, createUser, deleteUser } from "../tests/helpers/local.ts";

const base = process.env.PLAYWRIGHT_BASE_URL ?? "http://127.0.0.1:3000";
const out = process.argv[2] ?? ".playwright-admin";
const only = process.env.ONLY ? process.env.ONLY.split(",") : null;
await mkdir(out, { recursive: true });

const db = adminClient();
const { data: ev } = await db.from("events").select("id").eq("slug", "noche-de-salsa-y-bachata").single();
const routes = {
  ingresar: "/admin/ingresar", pedidos: "/admin", eventos: "/admin/eventos", evento: `/admin/eventos/${ev?.id}`, nuevo: "/admin/eventos/nuevo",
  resumen: "/admin/resumen", entradas: "/admin/entradas", usuarios: "/admin/usuarios", correos: "/admin/correos", mercadopago: "/admin/mercadopago",
  contacto: "/admin/sitio", portada: "/admin/sitio/portada", apariencia: "/admin/sitio/apariencia", drive: "/admin/drive", puerta: "/puerta/noche-de-salsa-y-bachata",
};
const admin = await createUser({ role: "admin" });
const browser = await chromium.launch();
try {
  for (const [vp, viewport] of [["escritorio", { width: 1440, height: 900 }], ["movil", { width: 390, height: 844 }]]) {
    const ctx = await browser.newContext({ viewport, reducedMotion: "reduce", deviceScaleFactor: 1 });
    const p = await ctx.newPage();
    await p.goto(base + "/admin/ingresar");
    await p.screenshot({ path: `${out}/${vp}-ingresar.png`, fullPage: true });
    await p.getByLabel("Correo electrónico").fill(admin.email);
    await p.getByLabel("Contraseña").fill(admin.password);
    await p.getByRole("button", { name: "Ingresar al panel" }).click();
    await p.waitForURL((u) => !u.pathname.startsWith("/admin/ingresar"), { timeout: 30000 });
    for (const [name, route] of Object.entries(routes)) {
      if (name === "ingresar" || (only && !only.includes(name))) continue;
      await p.goto(base + route, { timeout: 60000 });
      await p.evaluate(() => document.fonts.ready);
      await p.waitForTimeout(300);
      await p.screenshot({ path: `${out}/${vp}-${name}.png`, fullPage: true });
    }
    await ctx.close();
  }
} finally {
  await browser.close();
  await deleteUser(admin.id);
}
console.log(`ok → ${out}/`);
