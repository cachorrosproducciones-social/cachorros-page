import { describe, expect, it } from "vitest";
import { checkVideoHead } from "@/lib/files";

const ascii = (s: string) => [...s].map((c) => c.charCodeAt(0));
const head = (...b: number[]) => new Uint8Array([...b, ...new Array(16).fill(0)]);

describe("checkVideoHead (videos de la galería, por contenido)", () => {
  it("reconoce MP4 por la caja ftyp", () => {
    expect(checkVideoHead(head(0, 0, 0, 0x20, ...ascii("ftypisom")))).toEqual({ mime: "video/mp4", ext: "mp4" });
  });
  it("reconoce WebM por la cabecera EBML", () => {
    expect(checkVideoHead(head(0x1a, 0x45, 0xdf, 0xa3))).toEqual({ mime: "video/webm", ext: "webm" });
  });
  it("rechaza MOV de QuickTime (suele ser HEVC)", () => {
    expect(checkVideoHead(head(0, 0, 0, 0x14, ...ascii("ftypqt  ")))).toBeNull();
  });
  it("rechaza otros archivos y cabeceras cortas", () => {
    expect(checkVideoHead(head(0xff, 0xd8, 0xff))).toBeNull();
    expect(checkVideoHead(new Uint8Array([0x1a, 0x45]))).toBeNull();
  });
});
