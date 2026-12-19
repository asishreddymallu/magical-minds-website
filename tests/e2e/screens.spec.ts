import { test } from "@playwright/test";
import { waitForReady } from "./helpers";

/**
 * Review screenshots, one per route × viewport (project) × motion setting.
 * Saved to screenshots/phase-<PHASE>/ (gitignored). Set PHASE when gating a later phase.
 */
const PHASE = process.env.PHASE ?? "2";

const ROUTES = [
  { name: "home", path: "/" },
  { name: "about", path: "/about" },
  { name: "programs", path: "/programs" },
  { name: "competitions", path: "/competitions" },
  { name: "gallery", path: "/gallery" },
  { name: "faq", path: "/faq" },
  { name: "contact", path: "/contact" },
] as const;
const MOTION_SETTINGS = ["reduce", "no-preference"] as const;

for (const route of ROUTES) {
  for (const reducedMotion of MOTION_SETTINGS) {
    test(`screenshot ${route.name} (${reducedMotion} motion)`, async ({ page }, testInfo) => {
      await page.emulateMedia({ reducedMotion });
      await page.goto(route.path);
      // Fonts applied and React hydrated, so GSAP scenes are in a settled, repeatable state.
      await waitForReady(page);
      await page.screenshot({
        path: `screenshots/phase-${PHASE}/${route.name}-${testInfo.project.name}-${reducedMotion}.png`,
        fullPage: true,
      });
    });
  }
}
