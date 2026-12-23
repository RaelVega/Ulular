import { defineConfig } from "@playwright/test";

/**
 * Pruebas E2E en MODO DEMO (sin Supabase): reservas, panel y ajustes viven en
 * el localStorage de cada navegador, así que las pruebas no tocan la base de
 * datos real, no mandan avisos push al staff ni chocan con el límite de
 * reservas por IP.
 *
 * Las variables vacías pisan las de `.env.local` (Next no reemplaza las que ya
 * existen en el entorno). El build va a `.next-e2e` para no pisar el normal.
 */
const PORT = 3100;

const demoEnv = {
  NEXT_DIST_DIR: ".next-e2e",
  NEXT_PUBLIC_SUPABASE_URL: "",
  NEXT_PUBLIC_SUPABASE_ANON_KEY: "",
  SUPABASE_SERVICE_ROLE_KEY: "",
  NEXT_PUBLIC_SENTRY_DSN: "",
  NEXT_PUBLIC_VAPID_PUBLIC_KEY: "",
  VAPID_PRIVATE_KEY: "",
  NEXT_PUBLIC_TURNSTILE_SITE_KEY: "",
  TURNSTILE_SECRET_KEY: "",
  NEXT_PUBLIC_SITE_INDEXABLE: "",
};

export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? "github" : "list",
  use: {
    baseURL: `http://localhost:${PORT}`,
    locale: "es-MX",
    timezoneId: "America/Mexico_City",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [
    {
      name: "celular",
      use: {
        browserName: "chromium",
        viewport: { width: 375, height: 812 },
        deviceScaleFactor: 2,
        isMobile: true,
        hasTouch: true,
      },
    },
    {
      // iPad vertical (DESIGN.md §9): aquí se cortaba el botón de apartar.
      name: "tablet",
      use: {
        browserName: "chromium",
        viewport: { width: 768, height: 1024 },
        deviceScaleFactor: 2,
        isMobile: true,
        hasTouch: true,
      },
    },
    {
      name: "escritorio",
      use: { browserName: "chromium", viewport: { width: 1280, height: 800 } },
    },
  ],
  webServer: {
    command: `npm run build && npx next start -p ${PORT}`,
    url: `http://localhost:${PORT}`,
    env: demoEnv,
    reuseExistingServer: !process.env.CI,
    timeout: 300_000,
  },
});
