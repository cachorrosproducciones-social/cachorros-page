import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { blendOnBg, contrast, DEFAULT_ACCENT, deriveAccent, hexToHsl, hslToHex, isHexColor, isOpacity, MIN_OPACITY } from "@/lib/themes";

const css = readFileSync("src/app/globals.css", "utf8");
const CARD = "#141414";
const BG = "#0a0a0a";

describe("color de acento", () => {
  it("el acento base coincide con --hot / --hot-hi de :root", () => {
    const root = /:root\{([^}]*)\}/.exec(css)?.[1] ?? "";
    const hot = /--hot:\s*(#[0-9a-f]{6})/i.exec(root)?.[1];
    expect(hot?.toLowerCase()).toBe(DEFAULT_ACCENT);
  });

  it("valida el formato del color y de la transparencia", () => {
    expect(isHexColor("#ff5b2e")).toBe(true);
    for (const bad of ["ff5b2e", "#FF5B2E", "#fff", "rojo", "#ff5b2e;x", undefined, 5]) expect(isHexColor(bad)).toBe(false);
    expect(isOpacity(MIN_OPACITY)).toBe(true);
    expect(isOpacity(100)).toBe(true);
    for (const bad of [MIN_OPACITY - 1, 101, 55.5, "80"]) expect(isOpacity(bad)).toBe(false);
  });

  it("hex ↔ HSL es consistente", () => {
    expect(hexToHsl("#ff0000")).toEqual([0, 100, 50]);
    expect(hslToHex(120, 100, 50)).toBe("#00ff00");
    for (const hex of ["#ff5b2e", "#9b7bff", "#ffc233", "#f4f4f4"]) {
      const [h, s, l] = hexToHsl(hex);
      const back = hslToHex(h, s, l);
      expect(contrast(hex, back)).toBeLessThan(1.1); // misma percepción, salvo redondeo
    }
  });

  it("la transparencia se mezcla con el fondo", () => {
    expect(blendOnBg("#ffffff", 100)).toBe("#ffffff");
    expect(blendOnBg("#ffffff", 50)).toBe("#858585");
  });

  it("los colores claros pasan y el texto de acento cumple AA sobre fondo y tarjeta", () => {
    for (const hex of [DEFAULT_ACCENT, "#ff4d94", "#9b7bff", "#ffc233", "#f4f4f4", "#00bcd4", "#7cff6b"]) {
      const a = deriveAccent(hex, 100);
      expect(a.ok, hex).toBe(true);
      expect(a.hot).toBe(hex);
      expect(contrast(a.hotHi, BG), `${hex} hotHi/fondo`).toBeGreaterThanOrEqual(4.5);
      expect(contrast(a.hotHi, CARD), `${hex} hotHi/tarjeta`).toBeGreaterThanOrEqual(4.5);
      expect(contrast(BG, a.hotHi), `${hex} tinta/hover`).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("rechaza los colores oscuros, con o sin transparencia, y la transparencia puede volver ilegible un color claro", () => {
    expect(deriveAccent("#1a237e", 100).ok).toBe(false);
    expect(deriveAccent("#000000", 100).ok).toBe(false);
    expect(deriveAccent("#ffffff", MIN_OPACITY).ok).toBe(false);
    expect(deriveAccent("#ffffff", 100).ok).toBe(true);
  });

  it("con transparencia, --hot lleva color-mix y el texto de acento sigue opaco", () => {
    const a = deriveAccent("#ff5b2e", 80);
    expect(a.hot).toBe("color-mix(in srgb, #ff5b2e 80%, transparent)");
    expect(isHexColor(a.hotHi)).toBe(true);
  });

  it("la restricción de la base acepta solo #rrggbb en minúsculas y 40–100", () => {
    const sql = readFileSync("supabase/migrations/20261211120000_accent_color.sql", "utf8");
    expect(sql).toContain("'^#[0-9a-f]{6}$'");
    expect(sql).toContain(`between ${MIN_OPACITY} and 100`);
  });
});
