import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";

// Integración: requieren el stack local (npm run stack:up). Se agregan desde F03.
export default defineConfig({
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  test: { include: ["tests/integration/**/*.test.ts"], environment: "node", testTimeout: 30_000 },
});
