import { describe, expect, it } from "vitest";
import { parsePublicEnv, parseServerEnv } from "@/lib/env";

describe("env", () => {
  it("acepta variables públicas válidas", () => {
    const env = parsePublicEnv({
      NEXT_PUBLIC_SITE_URL: "http://127.0.0.1:3000",
      NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:58321",
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "clave",
    });
    expect(env.NEXT_PUBLIC_SUPABASE_URL).toBe("http://127.0.0.1:58321");
  });

  it("rechaza una URL inválida y una clave vacía", () => {
    expect(() =>
      parsePublicEnv({ NEXT_PUBLIC_SITE_URL: "no-es-url", NEXT_PUBLIC_SUPABASE_URL: "x", NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "" }),
    ).toThrow();
  });

  it("exige la URL interna de Supabase en el servidor", () => {
    expect(() => parseServerEnv({})).toThrow();
    expect(parseServerEnv({ SUPABASE_URL_INTERNAL: "http://host.docker.internal:58321" }).SUPABASE_URL_INTERNAL).toContain("58321");
  });
});
