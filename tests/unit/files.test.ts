import { describe, expect, it } from "vitest";
import { checkProof, MAX_PROOF_BYTES } from "@/lib/files";

const bytes = (...parts: (number[] | string)[]) =>
  Uint8Array.from(parts.flatMap((p) => (typeof p === "string" ? [...p].map((c) => c.charCodeAt(0)) : p)));

const PNG_HEAD = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const PNG_END = [0x49, 0x45, 0x4e, 0x44, 0xae, 0x42, 0x60, 0x82];

describe("checkProof (tipo real y carga completa)", () => {
  it("acepta PNG, JPEG y PDF completos", () => {
    expect(checkProof(bytes(PNG_HEAD, [1, 2, 3], PNG_END))).toMatchObject({ ok: true, kind: { mime: "image/png", ext: "png" } });
    expect(checkProof(bytes([0xff, 0xd8, 0xff, 0xe0], [1, 2, 3], [0xff, 0xd9]))).toMatchObject({ ok: true, kind: { mime: "image/jpeg" } });
    expect(checkProof(bytes("%PDF-1.4\n", "contenido", "\n%%EOF\n"))).toMatchObject({ ok: true, kind: { mime: "application/pdf" } });
  });

  it("tolera ceros de relleno al final de un JPEG", () => {
    expect(checkProof(bytes([0xff, 0xd8, 0xff], [9, 9], [0xff, 0xd9], [0, 0, 0]))).toMatchObject({ ok: true });
  });

  it("rechaza por contenido aunque el nombre o el tipo declarado digan otra cosa", () => {
    expect(checkProof(bytes("MZ\x90\x00 esto es un ejecutable"))).toEqual({ ok: false, reason: "tipo_no_permitido" });
    expect(checkProof(bytes("<html><script>alert(1)</script></html>"))).toEqual({ ok: false, reason: "tipo_no_permitido" });
    expect(checkProof(bytes("GIF89a......"))).toEqual({ ok: false, reason: "tipo_no_permitido" });
  });

  it("detecta archivos truncados (carga parcial)", () => {
    expect(checkProof(bytes(PNG_HEAD, [1, 2, 3]))).toEqual({ ok: false, reason: "incompleto" });
    expect(checkProof(bytes([0xff, 0xd8, 0xff], [1, 2, 3]))).toEqual({ ok: false, reason: "incompleto" });
    expect(checkProof(bytes("%PDF-1.4\n", "sin fin"))).toEqual({ ok: false, reason: "incompleto" });
  });

  it("rechaza vacío y más de 5 MiB", () => {
    expect(checkProof(new Uint8Array(0))).toEqual({ ok: false, reason: "vacio" });
    expect(checkProof(new Uint8Array(MAX_PROOF_BYTES + 1))).toEqual({ ok: false, reason: "demasiado_grande" });
  });
});
