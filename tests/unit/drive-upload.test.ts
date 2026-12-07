import { afterEach, describe, expect, it, vi } from "vitest";
import { CHUNK_BYTES } from "@/lib/drive/rules";
import { uploadResumable } from "@/lib/drive/upload-client";

type Reply = { status: number; range?: string } | "corte";

/** XMLHttpRequest de mentira: responde en orden lo que le indiquen y anota cada Content-Range. */
function fakeDrive(reply: (call: number) => Reply) {
  const ranges: string[] = [];
  vi.stubGlobal("XMLHttpRequest", class {
    upload = {};
    status = 0;
    onload = () => {};
    onerror = () => {};
    private range: string | null = null;
    open() {}
    setRequestHeader(_: string, value: string) { ranges.push(value); }
    getResponseHeader() { return this.range; }
    send() {
      const r = reply(ranges.length - 1);
      queueMicrotask(() => {
        if (r === "corte") return this.onerror();
        this.status = r.status;
        this.range = r.range ?? null;
        this.onload();
      });
    }
  });
  return ranges;
}

const size = CHUNK_BYTES + 10;
const file = new Blob([new Uint8Array(size)]);
const now = () => Promise.resolve();
afterEach(() => vi.unstubAllGlobals());

describe("carga reanudable", () => {
  it("sube en tramos hasta el final", async () => {
    const ranges = fakeDrive((i) => (i === 0 ? { status: 308, range: `bytes=0-${CHUNK_BYTES - 1}` } : { status: 200 }));
    await uploadResumable("u", file, () => {}, now);
    expect(ranges).toEqual([`bytes 0-${CHUNK_BYTES - 1}/${size}`, `bytes ${CHUNK_BYTES}-${size - 1}/${size}`]);
  });

  it("tras un corte pregunta cuánto llegó y sigue desde ahí", async () => {
    const ranges = fakeDrive((i) => (i === 0 ? "corte" : i === 1 ? { status: 308, range: "bytes=0-99" } : { status: 201 }));
    await uploadResumable("u", file, () => {}, now);
    expect(ranges[1]).toBe(`bytes */${size}`);
    expect(ranges[2]).toBe(`bytes 100-${100 + CHUNK_BYTES - 1 < size ? 100 + CHUNK_BYTES - 1 : size - 1}/${size}`);
  });

  it("si Drive nunca confirma avance, se rinde en vez de reenviar sin fin", async () => {
    const ranges = fakeDrive(() => ({ status: 308 }));
    await expect(uploadResumable("u", file, () => {}, now)).rejects.toThrow("avance");
    expect(ranges.length).toBeLessThan(10);
  });

  it("si la conexión no vuelve, informa el corte", async () => {
    fakeDrive(() => "corte");
    await expect(uploadResumable("u", file, () => {}, now)).rejects.toThrow("conexión");
  });
});
