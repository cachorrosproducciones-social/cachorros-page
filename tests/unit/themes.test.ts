import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { contrast, DEFAULT_THEME, isThemeId, THEME_IDS, THEMES } from "@/lib/themes";

const css = readFileSync("src/app/globals.css", "utf8");
const BG = "#0a0a0a";
const INK = "#0a0a0a";
const S1 = "#141414";

/** Lee --hot / --hot-hi de la hoja de estilos: el tema por defecto sale de :root; los demás, de [data-theme="…"]. */
function cssTokens(id: string) {
  const block = id === DEFAULT_THEME ? /:root\{([^}]*)\}/.exec(css)?.[1] : new RegExp(`\\[data-theme="${id}"\\]\\{([^}]*)\\}`).exec(css)?.[1];
  const hot = /--hot:\s*(#[0-9a-f]{6})/i.exec(block ?? "")?.[1];
  const hotHi = /--hot-hi:\s*(#[0-9a-f]{6})/i.exec(block ?? "")?.[1];
  return { hot, hotHi };
}

describe("temas de la web", () => {
  it("hay un tema por defecto válido y los ids se reconocen", () => {
    expect(isThemeId(DEFAULT_THEME)).toBe(true);
    expect(isThemeId("rosa-furioso")).toBe(false);
    expect(isThemeId(undefined)).toBe(false);
    expect(Object.keys(THEMES).sort()).toEqual([...THEME_IDS].sort());
  });

  for (const id of THEME_IDS) {
    const t = THEMES[id];
    it(`${id}: los colores de la hoja de estilos coinciden con themes.ts`, () => {
      const c = cssTokens(id);
      expect(c.hot?.toLowerCase()).toBe(t.hot);
      expect(c.hotHi?.toLowerCase()).toBe(t.hotHi);
    });
    it(`${id}: cumple contraste AA (botón con tinta, acento como texto sobre fondo y tarjeta)`, () => {
      expect(contrast(INK, t.hot), "tinta sobre el botón").toBeGreaterThanOrEqual(4.5);
      expect(contrast(t.hot, BG), "acento como borde/texto sobre el fondo").toBeGreaterThanOrEqual(4.5);
      expect(contrast(t.hotHi, BG), "texto de acento sobre el fondo").toBeGreaterThanOrEqual(4.5);
      expect(contrast(t.hotHi, S1), "texto de acento sobre tarjeta").toBeGreaterThanOrEqual(4.5);
      expect(contrast(INK, t.hotHi), "tinta sobre el hover").toBeGreaterThanOrEqual(4.5);
    });
  }

  it("los ids de la base y los del código son los mismos", () => {
    const sql = readFileSync("supabase/migrations/20261125010335_site_admin_panel.sql", "utf8");
    const ids = /theme in \(([^)]*)\)/.exec(sql)?.[1]?.match(/'([a-z]+)'/g)?.map((x) => x.replaceAll("'", ""));
    expect(ids?.sort()).toEqual([...THEME_IDS].sort());
  });
});
