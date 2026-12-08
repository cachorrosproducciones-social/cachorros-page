import { defineConfig, devices } from "@playwright/test";

const baseURL = process.env.PLAYWRIGHT_BASE_URL ?? "http://127.0.0.1:3000";

// Las pruebas que CAMBIAN los ajustes globales del sitio (contacto, portada, tema, galería, sponsors) corren aparte y al final, en su propio proyecto:
// los ajustes son una sola fila compartida y, en paralelo con los otros motores, se pisarían entre sí.
// Para correrlas solas: npx playwright test --project=site-admin --no-deps
const MUTATING = /(admin-site|gallery|sponsors|door-station)\.spec\.ts/;

export default defineConfig({
  testDir: "tests/e2e",
  outputDir: "test-results",
  workers: 3,
  reporter: [["list"], ["html", { open: "never", outputFolder: "playwright-report" }]],
  use: { baseURL, trace: "retain-on-failure", screenshot: "only-on-failure" },
  projects: [
    { name: "desktop-chromium", testIgnore: MUTATING, use: { ...devices["Desktop Chrome"], viewport: { width: 1280, height: 800 } } },
    { name: "mobile-chromium", testIgnore: MUTATING, use: { ...devices["Pixel 7"], viewport: { width: 390, height: 844 } } },
    // Segundo motor para el recorrido crítico (T10).
    { name: "mobile-webkit", testIgnore: MUTATING, use: { ...devices["iPhone 14"] } }, // Safari en iPhone: el motor que más usa el público en celular
    { name: "desktop-firefox", testIgnore: MUTATING, use: { ...devices["Desktop Firefox"], viewport: { width: 1280, height: 800 } } },
    { name: "site-admin", testMatch: MUTATING, dependencies: ["desktop-chromium", "mobile-chromium", "mobile-webkit", "desktop-firefox"], fullyParallel: false, use: { ...devices["Desktop Chrome"], viewport: { width: 1280, height: 900 } } },
  ],
  // Reutiliza lo que ya esté en :3000 (Compose o `npm run dev`). Si no hay nada, levanta `next dev`.
  webServer: process.env.PLAYWRIGHT_NO_SERVER
    ? undefined
    : { command: "npm run dev -- --hostname 127.0.0.1 --port 3000", url: `${baseURL}/api/health`, reuseExistingServer: true, timeout: 120_000, ignoreHTTPSErrors: true, gracefulShutdown: { signal: "SIGTERM", timeout: 5000 } },
});
