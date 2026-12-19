import { test } from "./fixtures";
import { waitForReady, waitForSublineSettled } from "./helpers";

/**
 * Review screenshots of the hero's first screen, per viewport (project) and motion setting, plus the
 * smallest phone we design for. Saved to screenshots/phase-<PHASE>/ (gitignored).
 */
const PHASE = process.env.PHASE ?? "4";
const MOTION_SETTINGS = ["reduce", "no-preference"] as const;

for (const reducedMotion of MOTION_SETTINGS) {
  test(`hero first screen (${reducedMotion} motion)`, async ({ page }, testInfo) => {
    await page.emulateMedia({ reducedMotion });
    await page.goto("/");
    await waitForReady(page);
    await waitForSublineSettled(page);
    await page.screenshot({ path: `screenshots/phase-${PHASE}/hero-${testInfo.project.name}-${reducedMotion}.png` });
  });
}

test("hero first screen on a 360×640 phone", async ({ page, isMobile }) => {
  test.skip(!isMobile, "Phones only.");
  await page.setViewportSize({ width: 360, height: 640 });
  await page.goto("/");
  await waitForReady(page);
  await waitForSublineSettled(page);
  await page.screenshot({ path: `screenshots/phase-${PHASE}/hero-phone-360x640.png` });
});
