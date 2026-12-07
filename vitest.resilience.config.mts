import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";

// Resiliencia: detienen/levantan servicios locales, así que corren solas y en serie (npm run test:resilience).
export default defineConfig({
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  test: { include: ["tests/resilience/**/*.test.ts"], environment: "node", testTimeout: 120_000, fileParallelism: false },
});
