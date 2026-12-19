import { defineConfig, devices } from "@playwright/test";
import { WEBGL_ARGS } from "./tests/e2e/chromium-args";

/**
 * `npm run capture:still`: draws the hero's still pictures from the real 3D abacus (docs/PLAN.md,
 * Phase 4, D1) into public/images/hero/. Runs against the dev server, as the capture page is a 404
 * in production builds; it starts one on 3001 unless one is running there already.
 */
const PORT = Number(process.env.CAPTURE_PORT ?? 3001);

export default defineConfig({
  testDir: "tests/capture",
  testMatch: "*.capture.ts",
  workers: 1,
  reporter: [["list"]],
  timeout: 120_000,
  use: {
    ...devices["Desktop Chrome"],
    baseURL: `http://localhost:${PORT}`,
    // The page sizes each canvas in CSS px at the still's pixel size.
    deviceScaleFactor: 1,
    launchOptions: { args: [...WEBGL_ARGS] },
  },
  webServer: {
    command: "npm run dev",
    url: `http://localhost:${PORT}`,
    reuseExistingServer: true,
    timeout: 120_000,
  },
});
