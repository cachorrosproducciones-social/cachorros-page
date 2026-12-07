import { describe, expect, it } from "vitest";
import { checkImage, MAX_IMAGE_BYTES } from "@/lib/files";

const bytes = (...n: number[]) => new Uint8Array(n);
const PNG_HEAD = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const PNG_END = [0x49, 0x45, 0x4e, 0x44, 0xae, 0x42, 0x60, 0x82];
function webp(total: number, declaredPlus8 = total) {
  const b = new Uint8Array(total);
  b.set([0x52, 0x49, 0x46, 0x46], 0);
  const size = declaredPlus8 - 8;
  b.set([size & 255, (size >> 8) & 255, (size >> 16) & 255, (size >> 24) & 255], 4);
  b.set([0x57, 0x45, 0x42, 0x50], 8);
  return b;
}

describe("imágenes del sitio (por contenido, no por nombre)", () => {
  it("acepta PNG, JPEG y WebP completos", () => {
    expect(checkImage(bytes(...PNG_HEAD, 1, 2, 3, ...PNG_END))).toMatchObject({ ok: true, kind: { mime: "image/png", ext: "png" } });
    expect(checkImage(bytes(0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 0xff, 0xd9))).toMatchObject({ ok: true, kind: { mime: "image/jpeg", ext: "jpg" } });
    expect(checkImage(webp(40))).toMatchObject({ ok: true, kind: { mime: "image/webp", ext: "webp" } });
  });
  it("rechaza archivos truncados", () => {
    expect(checkImage(bytes(...PNG_HEAD, 1, 2, 3))).toMatchObject({ ok: false, reason: "incompleto" });
    expect(checkImage(bytes(0xff, 0xd8, 0xff, 0xe0, 1, 2, 3))).toMatchObject({ ok: false, reason: "incompleto" });
    expect(checkImage(webp(40, 100))).toMatchObject({ ok: false, reason: "incompleto" });
  });
  it("rechaza un PDF, un ejecutable o texto con nombre de imagen", () => {
    const pdf = new TextEncoder().encode("%PDF-1.4\n...\n%%EOF");
    expect(checkImage(pdf)).toMatchObject({ ok: false, reason: "tipo_no_permitido" });
    expect(checkImage(bytes(0x4d, 0x5a, 0x90, 0x00, 3, 0, 0, 0))).toMatchObject({ ok: false, reason: "tipo_no_permitido" });
    expect(checkImage(new TextEncoder().encode("<svg onload=alert(1)></svg>"))).toMatchObject({ ok: false, reason: "tipo_no_permitido" });
  });
  it("rechaza vacío y demasiado grande", () => {
    expect(checkImage(new Uint8Array(0))).toMatchObject({ ok: false, reason: "vacio" });
    expect(checkImage(new Uint8Array(MAX_IMAGE_BYTES + 1))).toMatchObject({ ok: false, reason: "demasiado_grande" });
  });
});
