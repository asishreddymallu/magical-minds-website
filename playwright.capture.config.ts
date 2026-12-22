import { defineConfig, devices } from "@playwright/test";
import { WEBGL_ARGS } from "./tests/e2e/chromium-args";

/**
 * The pictures drawn from our own 3D scenes, through the dev server, as their pages are a 404 in
 * production builds: `npm run capture:still` draws the hero's stills of the abacus (docs/PLAN.md,
 * Phase 4, D1) into public/images/hero/, `npm run capture:frames` the Stars finale's frames and
 * posters (Phase 5d) into public/images/journey/stars/, `npm run capture:og` each page's link preview
 * (Phase 7) into its route folder. It uses the dev server on CAPTURE_PORT
 * (3001 unless set) when one is running there, and otherwise starts one on that port.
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
    command: `npx next dev -p ${PORT}`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: true,
    timeout: 120_000,
  },
});
