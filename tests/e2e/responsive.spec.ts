import { mkdirSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { adminClient, clientAs, confirmedOrder, createUser, deleteUser, reserveAs, type TestUser } from "../helpers/local";
import { loginUI, loginStaffUI } from "./helpers";

// Barrido responsive: cada pantalla se mide en tamaños de dispositivos reales (vertical y horizontal), en un barrido continuo de
// 320 a 1400 px cada 20 px (donde suelen romperse los puntos de corte) y en pantallas grandes (hasta 3840 px).
// Se miden: desborde del documento, elementos fuera del viewport, texto recortado, controles táctiles demasiado chicos,
// texto ilegible, imágenes deformadas y tarjetas que se pisan. RESP_SHOTS=1 guarda capturas en docs/evidencia/responsive/.
const DEVICES: Array<[number, number]> = [
  [320, 568], [360, 640], [375, 667], [390, 844], [412, 915], [430, 932], [480, 854],
  [568, 320], [667, 375], [844, 390], [932, 430],
  [600, 960], [768, 1024], [820, 1180], [1024, 768], [1024, 1366], [1180, 820],
  [1280, 720], [1366, 768], [1440, 900], [1536, 864], [1920, 1080], [2560, 1440], [3440, 1440], [3840, 2160],
];
const SWEEP: Array<[number, number]> = [];
for (let w = 320; w <= 1400; w += 20) SWEEP.push([w, 800]);

const PUBLIC = ["/", "/eventos", "/eventos/noche-de-salsa-y-bachata", "/eventos/bachata-sensual", "/eventos/fusion-de-fin-de-ano", "/galeria", "/registro", "/ingresar", "/recuperar", "/privacidad", "/condiciones", "/eventos/no-existe"];
const BUYER = ["/cuenta", "/cuenta/entradas", "/cuenta/pedidos/{paid}", "/cuenta/pedidos/{open}", "/comprar/noche-de-salsa-y-bachata"];
const STAFF = ["/admin", "/admin/eventos", "/admin/eventos/nuevo", "/admin/eventos/{evento}", "/admin/correos", "/admin/mercadopago", "/admin/resumen", "/admin/entradas", "/admin/usuarios", "/admin/sitio", "/admin/sitio/portada", "/admin/sitio/apariencia", "/admin/drive", "/puerta/noche-de-salsa-y-bachata"];

/** Corre dentro de la página. Devuelve una lista de hallazgos legibles. */
async function measure(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const out: string[] = [];
    const vw = document.documentElement.clientWidth;
    const small = vw <= 1024;
    const name = (el: Element) => {
      const t = el.tagName.toLowerCase();
      const cls = typeof (el as HTMLElement).className === "string" ? (el as HTMLElement).className.trim().split(/\s+/).slice(0, 2).join(".") : "";
      const txt = (el.textContent ?? "").trim().replace(/\s+/g, " ").slice(0, 28);
      return `${t}${cls ? "." + cls : ""}${txt ? ` «${txt}»` : ""}`;
    };
    const visible = (el: Element) => {
      const cs = getComputedStyle(el);
      if (cs.display === "none" || cs.visibility === "hidden" || Number(cs.opacity) === 0) return false;
      const r = el.getBoundingClientRect();
      return r.width > 0 && r.height > 0;
    };
    // ¿Está dentro de un contenedor que desplaza o recorta a propósito (carrusel, cinta, tabla con scroll)?
    const clippedByAncestor = (el: Element) => {
      for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
        const cs = getComputedStyle(p);
        if (/(auto|scroll|hidden|clip)/.test(cs.overflowX)) return true;
      }
      return false;
    };
    // Los campos señuelo (anti-spam) se esconden a propósito muy fuera de pantalla: no son un defecto.
    const srOnly = (el: Element) => { const r = el.getBoundingClientRect(); return r.width <= 1 || r.height <= 1 || r.left < -5000; };

    if (document.documentElement.scrollWidth > vw) out.push(`DESBORDE del documento: ${document.documentElement.scrollWidth}px > ${vw}px`);

    const all = Array.from(document.body.querySelectorAll("*")).filter((el) => visible(el) && !srOnly(el));
    const seen = new Set<string>();
    const add = (m: string) => { if (!seen.has(m)) { seen.add(m); out.push(m); } };

    for (const el of all) {
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      // 1. Fuera del viewport
      if (cs.position !== "fixed" && !clippedByAncestor(el) && (r.right > vw + 1 || r.left < -1)) add(`FUERA del viewport (${Math.round(r.left)}→${Math.round(r.right)} de ${vw}): ${name(el)}`);
      // 2. Texto recortado por el propio elemento
      if (/(hidden|clip)/.test(cs.overflowX) && el.scrollWidth > el.clientWidth + 2 && (el.textContent ?? "").trim() && cs.textOverflow !== "ellipsis" && !el.closest("[aria-hidden='true'], .marquee, .ticker, .strip")) {
        add(`TEXTO recortado (${el.scrollWidth}>${el.clientWidth}): ${name(el)}`);
      }
      // 3. Texto demasiado chico
      const own = Array.from(el.childNodes).some((n) => n.nodeType === 3 && (n.textContent ?? "").trim().length > 1);
      if (own && parseFloat(cs.fontSize) < 12) add(`TEXTO < 12px (${cs.fontSize}): ${name(el)}`);
      // 4. Controles táctiles (WCAG 2.2: mínimo 24×24; recomendado 44×44 en pantallas chicas)
      if (small && el.matches("button, a[href], input:not([type=hidden]), select, textarea, [role=button], [role=tab], summary")) {
        const inline = cs.display === "inline" && el.matches("a");
        const w = Math.round(r.width), h = Math.round(r.height);
        if (!inline && (w < 24 || h < 24)) add(`TÁCTIL < 24px (${w}×${h}): ${name(el)}`);
      }
      // 5. Imagen deformada
      if (el instanceof HTMLImageElement && el.naturalWidth > 0 && cs.objectFit === "fill") {
        const natural = el.naturalWidth / el.naturalHeight, shown = r.width / r.height;
        if (Math.abs(natural - shown) / natural > 0.03) add(`IMAGEN deformada (natural ${natural.toFixed(2)} vs ${shown.toFixed(2)}): ${name(el)}`);
      }
    }
    // 6. Elementos frontales que se pisan entre hermanos de una grilla (tarjetas superpuestas)
    for (const g of document.body.querySelectorAll("[class*='grid'], .cols2, .dash, .tickets, .events, .cards")) {
      if (!visible(g)) continue;
      const kids = Array.from(g.children).filter((c) => visible(c) && getComputedStyle(c).position !== "absolute" && getComputedStyle(c).position !== "fixed");
      for (let i = 0; i < kids.length; i++) for (let j = i + 1; j < kids.length; j++) {
        const a = kids[i]!.getBoundingClientRect(), b = kids[j]!.getBoundingClientRect();
        const ox = Math.min(a.right, b.right) - Math.max(a.left, b.left), oy = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
        if (ox > 4 && oy > 4) add(`SUPERPUESTOS (${Math.round(ox)}×${Math.round(oy)}): ${name(kids[i]!)} / ${name(kids[j]!)}`);
      }
    }
    return out;
  });
}

/** Agrupa el mismo hallazgo en varios tamaños: «mensaje  ← 320, 360, 375…». */
function compact(list: string[]): string[] {
  const by = new Map<string, string[]>();
  for (const p of list) {
    const m = /^\[([^\]]+)\] (.*)$/.exec(p);
    const key = m ? m[2]! : p;
    const arr = by.get(key) ?? [];
    arr.push(m ? m[1]! : "");
    by.set(key, arr);
  }
  return [...by].map(([k, w]) => `${k}  ← ${w.length > 6 ? w.slice(0, 3).join(", ") + ` … (${w.length} tamaños, hasta ${w[w.length - 1]})` : w.join(", ")}`);
}

async function settle(page: Page) {
  await page.waitForTimeout(120);
}

async function sweep(page: Page, label: string, sizes: Array<[number, number]>, shots: boolean) {
  const problems: string[] = [];
  for (const [w, h] of sizes) {
    await page.setViewportSize({ width: w, height: h });
    await settle(page);
    for (const f of await measure(page)) problems.push(`[${w}×${h}] ${f}`);
    if (shots && [360, 768, 1280, 1920].includes(w)) {
      mkdirSync("docs/evidencia/responsive", { recursive: true });
      await page.screenshot({ path: `docs/evidencia/responsive/${label.replace(/[^a-z0-9]+/gi, "_")}-${w}.png`, fullPage: true });
    }
  }
  return problems;
}

async function visit(page: Page, route: string, label: string) {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto(route);
  await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
  await page.waitForTimeout(900); // fin de los fundidos de entrada
  // Fuerza la carga de imágenes diferidas
  await page.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 600) { window.scrollTo(0, y); await new Promise((r) => setTimeout(r, 30)); } window.scrollTo(0, 0); });
  const problems = [...(await sweep(page, label, DEVICES, process.env.RESP_SHOTS === "1")), ...(await sweep(page, label, SWEEP, false))];
  expect(compact(problems), `${route}`).toEqual([]);
}

test.describe("responsive · públicas", () => {
  test.setTimeout(180_000);
  for (const route of PUBLIC) test(route, async ({ page }) => { await visit(page, route, `pub${route}`); });
});

test.describe("responsive · comprador (con datos largos y entradas)", () => {
  test.setTimeout(180_000);
  let user: TestUser, payer: TestUser;
  let paid = "", open = "";
  test.beforeAll(async () => {
    user = await createUser({ name: "María de los Ángeles Fernández-Villanueva de la Torre" });
    payer = await createUser({ role: "payments" });
    paid = (await confirmedOrder(user, payer, { quantity: 3 })).code;
    open = (await reserveAs(user, "noche-de-salsa-y-bachata", 2)).code;
  });
  test.afterAll(async () => { await deleteUser(user.id); await deleteUser(payer.id); });
  for (const route of BUYER) {
    test(route, async ({ page }) => {
      await loginUI(page, user);
      await visit(page, route.replace("{paid}", paid).replace("{open}", open), `buyer${route.replace(/\{.*?\}/, "x")}`);
    });
  }
});

test.describe("responsive · personal (con datos)", () => {
  test.setTimeout(180_000);
  let admin: TestUser, buyer: TestUser;
  let eventId = "";
  test.beforeAll(async () => {
    admin = await createUser({ role: "admin" });
    buyer = await createUser({ name: "Compradora con un nombre extraordinariamente largo para probar" });
    eventId = (await adminClient().from("events").select("id").eq("slug", "noche-de-salsa-y-bachata").single()).data!.id;
    // Un pedido con comprobante para que la cola de conciliación tenga contenido, .
    const { id } = await reserveAs(buyer);
    const db = await clientAs(buyer);
    await db.rpc("attach_payment_proof", { p_order_id: id, p_storage_path: `tests/${id}/resp.png`, p_mime_type: "image/png", p_size_bytes: 1000, p_operation_id: "1234567890123" } as never);
  });
  test.afterAll(async () => {
    await deleteUser(buyer.id); await deleteUser(admin.id);
  });
  for (const route of STAFF) {
    test(route, async ({ page }) => {
      await loginStaffUI(page, admin);
      await visit(page, route.replace("{evento}", eventId), `staff${route.replace(/\{.*?\}/, "x")}`);
    });
  }
});

test.describe("responsive · estados interactivos", () => {
  test.setTimeout(120_000);
  test("menú móvil abierto: cabe y no tapa más de lo debido", async ({ page }) => {
    const problems: string[] = [];
    for (const [w, h] of [[320, 568], [375, 667], [390, 844], [568, 320], [667, 375], [768, 1024]] as Array<[number, number]>) {
      await page.setViewportSize({ width: w, height: h });
      await page.goto("/");
      const trigger = page.getByRole("button", { name: /menú/i });
      if (await trigger.isVisible()) {
        await trigger.click();
        await page.waitForTimeout(400);
        for (const f of await measure(page)) problems.push(`[${w}×${h}] ${f}`);
        // En horizontal de poca altura todo el menú debe poder alcanzarse (desplazable o completo).
        const nav = page.getByRole("dialog").or(page.locator("nav[aria-label]").last());
        const last = nav.getByRole("link").last();
        if (await last.count()) { await last.scrollIntoViewIfNeeded(); const b = await last.boundingBox(); if (b && (b.y + b.height > h + 1 || b.y < -1)) problems.push(`[${w}×${h}] último enlace del menú inalcanzable`); }
        await page.keyboard.press("Escape");
      }
    }
    expect(compact(problems)).toEqual([]);
  });

  test("formularios con error visible (ingreso y registro) no se rompen en chico", async ({ page }) => {
    const problems: string[] = [];
    await page.setViewportSize({ width: 320, height: 568 });
    await page.goto("/ingresar");
    await page.getByLabel("Correo electrónico").fill("correo-invalido-demasiado-largo-para-una-pantalla-chica@dominio-de-prueba-muy-largo.example.test");
    await page.getByLabel("Contraseña").fill("x");
    await page.getByRole("button", { name: "Ingresar" }).click();
    await page.waitForTimeout(1500);
    for (const f of await measure(page)) problems.push(`[320] ${f}`);
    await page.goto("/registro");
    await page.getByRole("button", { name: /crear cuenta/i }).click({ force: true, timeout: 5000 });
    await page.waitForTimeout(600);
    for (const f of await measure(page)) problems.push(`[320 registro] ${f}`);
    expect(compact(problems)).toEqual([]);
  });

  test("zoom de texto al 200 % no rompe la portada ni la agenda", async ({ page }) => {
    const problems: string[] = [];
    for (const route of ["/", "/eventos", "/eventos/noche-de-salsa-y-bachata"]) {
      await page.setViewportSize({ width: 640, height: 800 }); // 1280 px a 200 %
      await page.goto(route);
      await page.addStyleTag({ content: "html{font-size:200% !important}" });
      await page.waitForTimeout(500);
      for (const f of await measure(page)) problems.push(`[${route} 200%] ${f}`);
    }
    expect(compact(problems)).toEqual([]);
  });
});
