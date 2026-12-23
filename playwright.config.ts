import { readFileSync } from "node:fs";
import { parseEnv } from "node:util";
import { loadEnvConfig } from "@next/env";
import { defineConfig, devices } from "@playwright/test";

// Load .env.local the same way Next.js does, so tests see the app's NEXT_PUBLIC_ values.
loadEnvConfig(process.cwd());

/** E2E runs against a production build on its own port, so it never clashes with `npm run dev` (3001). */
const PORT = Number(process.env.E2E_PORT ?? 3101);
const baseURL = process.env.E2E_BASE_URL ?? `http://localhost:${PORT}`;

/**
 * What the e2e build was made with (`npm run build:e2e`): the booking form's settings, and the placeholders
 * shown. The form's action reads both again when a request comes (src/lib/demo/form-gate.ts), so the server
 * gets them whatever the shell holds: without PLACEHOLDER_CONTENT the page would show the form and the
 * action would answer "closed".
 */
const DEMO_FORM_ENV = {
  ...(parseEnv(readFileSync("tests/e2e/demo-form.env", "utf8")) as Record<string, string>),
  PLACEHOLDER_CONTENT: "show",
};

export default defineConfig({
  testDir: "tests/e2e",
  // Empties the booking form's local store and outbox, whose hourly limits a run would otherwise carry over.
  globalSetup: "./tests/e2e/demo-form-setup.ts",
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 2 : 0,
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL,
    trace: "retain-on-failure",
  },
  projects: [
    {
      // Most parents visit on Android phones (DESIGN.md §1).
      name: "phone-375",
      use: { ...devices["Pixel 7"], viewport: { width: 375, height: 812 } },
    },
    {
      // Tablet landscape: the first width that gets the desktop navbar, and its tightest fit.
      name: "tablet-1024",
      use: { ...devices["Desktop Chrome"], viewport: { width: 1024, height: 768 } },
    },
    {
      name: "desktop-1440",
      use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } },
    },
  ],
  // Needs `npm run build` first. Set E2E_BASE_URL to test an already running server instead.
  webServer: process.env.E2E_BASE_URL
    ? undefined
    : {
        command: `npx next start -p ${PORT}`,
        env: DEMO_FORM_ENV,
        url: baseURL,
        reuseExistingServer: !process.env.CI,
        timeout: 60_000,
      },
});
