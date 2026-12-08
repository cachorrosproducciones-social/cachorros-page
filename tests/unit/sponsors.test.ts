import { describe, expect, it } from "vitest";
import { normalizeSponsorName, normalizeSponsorUrl, sponsorAlt, sponsorLinkLabel } from "@/lib/sponsors-shared";

describe("sponsors: enlace", () => {
  it("vacío = sin enlace", () => {
    expect(normalizeSponsorUrl("")).toEqual({ ok: true, url: null });
    expect(normalizeSponsorUrl("   ")).toEqual({ ok: true, url: null });
    expect(normalizeSponsorUrl(null)).toEqual({ ok: true, url: null });
  });

  it("sin esquema se completa con https://", () => {
    expect(normalizeSponsorUrl("instagram.com/marca")).toEqual({ ok: true, url: "https://instagram.com/marca" });
    expect(normalizeSponsorUrl(" www.marca.com.ar ")).toEqual({ ok: true, url: "https://www.marca.com.ar/" });
  });

  it("acepta http y https completos", () => {
    expect(normalizeSponsorUrl("https://www.facebook.com/marca?ref=1")).toEqual({ ok: true, url: "https://www.facebook.com/marca?ref=1" });
    expect(normalizeSponsorUrl("http://marca.com")).toEqual({ ok: true, url: "http://marca.com/" });
  });

  it("rechaza esquemas peligrosos, direcciones sin dominio y credenciales", () => {
    for (const bad of ["javascript:alert(1)", "mailto:a@b.com", "data:text/html,hola", "ftp://marca.com", "localhost:3000", "https://marca", "https://user:pass@marca.com", "no es una url"]) {
      expect(normalizeSponsorUrl(bad).ok, bad).toBe(false);
    }
  });

  it("rechaza enlaces de más de 300 caracteres", () => {
    expect(normalizeSponsorUrl(`https://marca.com/${"a".repeat(300)}`).ok).toBe(false);
  });

  it("rótulo legible del enlace", () => {
    expect(sponsorLinkLabel("https://www.instagram.com/marca/")).toBe("instagram.com/marca");
    expect(sponsorLinkLabel("https://marca.com/")).toBe("marca.com");
  });
});

describe("sponsors: nombre y texto alternativo", () => {
  it("nombre opcional, recortado y hasta 80 caracteres", () => {
    expect(normalizeSponsorName("  ")).toEqual({ ok: true, name: null });
    expect(normalizeSponsorName("  Bodega   Lo  de Juan ")).toEqual({ ok: true, name: "Bodega Lo de Juan" });
    expect(normalizeSponsorName("x".repeat(81)).ok).toBe(false);
  });

  it("alt: nombre; sin nombre, a dónde lleva; sin nada, genérico", () => {
    expect(sponsorAlt("Bodega")).toBe("Bodega");
    expect(sponsorAlt(null, "https://www.instagram.com/bodega")).toBe("Sponsor: instagram.com/bodega");
    expect(sponsorAlt("", null)).toBe("Sponsor de Cachorros Producciones");
  });
});
