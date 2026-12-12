import { describe, expect, it } from "vitest";
import { capRange, dimsOf, kindOf, matchEvent, orderGroups, RANGE_CAP, thumbAt, type DriveFile } from "@/lib/gallery-drive-rules";

const events = [
  { title: "Noche de Salsa y Bachata", slug: "noche-de-salsa-y-bachata", startsAt: "2026-05-01T00:00:00Z" },
  { title: "Salsa", slug: "salsa", startsAt: "2026-03-01T00:00:00Z" },
];

describe("galería en Drive", () => {
  it("asocia la carpeta al evento por título, sin tildes ni mayúsculas, y gana el más específico", () => {
    expect(matchEvent("CS0001 · Noche de Salsa y Bachata", events)?.slug).toBe("noche-de-salsa-y-bachata");
    expect(matchEvent("fotos SALSA", events)?.slug).toBe("salsa");
    expect(matchEvent("Cumpleaños", events)).toBeNull();
  });

  it("solo acepta fotos web/HEIC y videos", () => {
    expect(kindOf("image/jpeg")).toBe("image");
    expect(kindOf("image/heic")).toBe("image");
    expect(kindOf("video/quicktime")).toBe("video");
    expect(kindOf("image/gif")).toBeNull();
    expect(kindOf("application/pdf")).toBeNull();
  });

  it("calcula la proporción y respeta el giro", () => {
    const f = (r: number): DriveFile => ({ id: "x", name: "a", mimeType: "image/jpeg", imageMediaMetadata: { width: 4000, height: 3000, rotation: r } });
    expect(dimsOf(f(0))).toEqual({ width: 4000, height: 3000 });
    expect(dimsOf(f(1))).toEqual({ width: 3000, height: 4000 });
    expect(dimsOf({ id: "x", name: "a", mimeType: "image/jpeg" })).toEqual({ width: 4, height: 5 });
  });

  it("ordena: eventos (el más nuevo primero), otras carpetas, y lo suelto al final", () => {
    const out = orderGroups([
      { folder: null, event: null, files: [] },
      { folder: { id: "b", name: "b", createdTime: "2026-06-01T00:00:00Z" }, event: null, files: [] },
      { folder: { id: "s", name: "s" }, event: events[1]!, files: [] },
      { folder: { id: "n", name: "n" }, event: events[0]!, files: [] },
    ]);
    expect(out.map((g) => g.folder?.id ?? "raiz")).toEqual(["n", "s", "b", "raiz"]);
  });

  it("nunca baja más de RANGE_CAP por pedido", () => {
    expect(capRange(null)).toBe(`bytes=0-${RANGE_CAP - 1}`);
    expect(capRange("bytes=0-")).toBe(`bytes=0-${RANGE_CAP - 1}`);
    expect(capRange("bytes=100-199")).toBe("bytes=100-199");
    expect(capRange("bytes=1000-99999999")).toBe(`bytes=1000-${1000 + RANGE_CAP - 1}`);
    expect(capRange("basura")).toBe(`bytes=0-${RANGE_CAP - 1}`);
  });

  it("pide la miniatura con el ancho que se necesita", () => {
    expect(thumbAt("https://lh3.googleusercontent.com/abc=s220", 1400)).toBe("https://lh3.googleusercontent.com/abc=w1400");
  });
});
