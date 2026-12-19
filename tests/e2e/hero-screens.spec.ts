import type { Page, TestInfo } from "@playwright/test";
import { blockWebGLContexts, rodCountFor, svgAbacusValue, tapBead, waitForAbacusSettled } from "./abacus-helpers";
import { WEBGL_ARGS } from "./chromium-args";
import { expect, test } from "./fixtures";
import { waitForReady, waitForSublineSettled } from "./helpers";

/**
 * Review screenshots of the hero's first screen, per viewport (project): the 3D abacus after its
 * intro, after taps and with keyboard focus; the SVG abacus kept when WebGL fails; the still picture
 * for reduced motion and for a low-end device; and the smallest phone we design for. Saved to
 * screenshots/phase-<PHASE>/ (gitignored).
 */
test.use({ liveAbacus: true, launchOptions: { args: [...WEBGL_ARGS] } });
test.describe.configure({ timeout: 120_000 });

const PHASE = process.env.PHASE ?? "4";

const shoot = (page: Page, testInfo: TestInfo, state: string) =>
  page.screenshot({ path: `screenshots/phase-${PHASE}/hero-${state}-${testInfo.project.name}.png` });

async function openHero(page: Page): Promise<void> {
  await page.goto("/");
  await waitForReady(page);
  await waitForSublineSettled(page);
}

test("the 3D abacus once its intro has settled", async ({ page }, testInfo) => {
  await openHero(page);
  await waitForAbacusSettled(page);
  await shoot(page, testInfo, "intro-settled");
});

test("the 3D abacus after a few taps", async ({ page, isMobile }, testInfo) => {
  await openHero(page);
  await waitForAbacusSettled(page);
  const units = rodCountFor(page) - 1;
  // 627 → 622 (lift the ones' upper bead) → 672 (bring the tens' upper bead down).
  await tapBead(page, isMobile, units, { upper: true, lower: 2 }, { kind: "upper" });
  await waitForAbacusSettled(page);
  await tapBead(page, isMobile, units - 1, { upper: false, lower: 2 }, { kind: "upper" });
  await waitForAbacusSettled(page);
  await shoot(page, testInfo, "after-taps");
});

test("the 3D abacus with keyboard focus on a rod", async ({ page }, testInfo) => {
  await openHero(page);
  await waitForAbacusSettled(page);
  for (let presses = 0; presses < 40; presses++) {
    await page.keyboard.press("Tab");
    if (await page.evaluate(() => document.activeElement?.getAttribute("role") === "spinbutton")) break;
  }
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowUp");
  await waitForAbacusSettled(page);
  await shoot(page, testInfo, "keyboard-focus");
});

test("the SVG abacus, kept at 627, when WebGL fails on the way", async ({ page }, testInfo) => {
  await blockWebGLContexts(page);
  await openHero(page);
  await expect(page.locator(".abacus-figure")).toHaveAttribute("data-webgl", "failed", { timeout: 30_000 });
  await expect.poll(() => svgAbacusValue(page)).toBe(627);
  // The beads glide there (globals.css): let the last of them land.
  await page
    .locator('[data-stage-visual="svg"]')
    .evaluate((layer) => Promise.all(layer.getAnimations({ subtree: true }).map((glide) => glide.finished)));
  await shoot(page, testInfo, "webgl-failed");
});

test("the still picture under reduced motion", async ({ page }, testInfo) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await openHero(page);
  await shoot(page, testInfo, "reduced-motion");
});

test("the still picture on a low-end device", async ({ page }, testInfo) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "deviceMemory", { value: 1, configurable: true });
  });
  await openHero(page);
  await shoot(page, testInfo, "low-end");
});

test("the 3D abacus on a 360×640 phone", async ({ page, isMobile }) => {
  test.skip(!isMobile, "Phones only.");
  await page.setViewportSize({ width: 360, height: 640 });
  await openHero(page);
  await waitForAbacusSettled(page);
  await page.screenshot({ path: `screenshots/phase-${PHASE}/hero-intro-settled-phone-360x640.png` });
});
