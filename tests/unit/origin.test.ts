import { describe, expect, it } from "vitest";
import { isSameOrigin, requestOrigin } from "@/lib/origin";

const h = (o: Record<string, string>) => ({ get: (n: string) => o[n.toLowerCase()] ?? null });

describe("protección de origen (mutaciones con sesión)", () => {
  it("acepta el mismo sitio por cualquier dirección con la que se lo sirve", () => {
    expect(isSameOrigin(h({ host: "127.0.0.1:3000", origin: "http://127.0.0.1:3000" }))).toBe(true);
    expect(isSameOrigin(h({ host: "localhost:3000", origin: "http://localhost:3000" }))).toBe(true);
    expect(isSameOrigin(h({ host: "192.168.1.20:3000", origin: "http://192.168.1.20:3000" }))).toBe(true);
    expect(isSameOrigin(h({ host: "cachorros.example", "x-forwarded-proto": "https", origin: "https://cachorros.example" }))).toBe(true);
  });
  it("detrás de un proxy usa el host reenviado", () => {
    expect(isSameOrigin(h({ host: "0.0.0.0:3000", "x-forwarded-host": "cachorros.example", origin: "https://cachorros.example" }))).toBe(true);
  });
  it("rechaza otro sitio, aunque se parezca", () => {
    expect(isSameOrigin(h({ host: "localhost:3000", origin: "https://evil.example" }))).toBe(false);
    expect(isSameOrigin(h({ host: "localhost:3000", origin: "http://localhost:4000" }))).toBe(false);
    expect(isSameOrigin(h({ host: "localhost:3000", origin: "http://localhost:3000.evil.example" }))).toBe(false);
    expect(isSameOrigin(h({ host: "127.0.0.1:3000", origin: "http://localhost:3000" }))).toBe(false); // otro host = otro sitio para el navegador
  });
  it("rechaza un Origin ilegible o sin Host; sin Origin (no es un navegador) se acepta", () => {
    expect(isSameOrigin(h({ host: "localhost:3000", origin: "no-es-una-url" }))).toBe(false);
    expect(isSameOrigin(h({ origin: "http://localhost:3000" }))).toBe(false);
    expect(isSameOrigin(h({ host: "localhost:3000" }))).toBe(true);
  });
  it("arma el origen de regreso con la misma dirección", () => {
    expect(requestOrigin(h({ host: "localhost:3000" }))).toBe("http://localhost:3000");
    expect(requestOrigin(h({ host: "x", "x-forwarded-proto": "https" }))).toBe("https://x");
    expect(requestOrigin(h({}))).toBeNull();
  });
});
