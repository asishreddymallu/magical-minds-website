import type { Page } from "@playwright/test";
import { LOW_END_ATTRIBUTE } from "../../src/lib/device/device-script";
import { formatAbacusValue } from "../../src/lib/abacus/labels";
import {
  blockWebGLContexts,
  expectAbacusShows,
  recordThreeDScripts,
  rodCountFor,
  STAGE,
  svgAbacusValue,
  tapBead,
  waitForAbacusSettled,
} from "./abacus-helpers";
import { WEBGL_ARGS } from "./chromium-args";
import { expect, test } from "./fixtures";
import { CLS_LIMIT, layoutShifts, waitForReady } from "./helpers";

/**
 * Visitors who get no 3D (docs/PLAN.md, Phase 4, D1). Reduced motion and a low-end device are known
 * before the first paint: they see the still picture of the abacus at 627, and three.js never loads.
 * No WebGL 2, or WebGL failing on the way, is known only after it: the SVG abacus already on screen
 * stays, at 627 (or the visitor's own number), and the still is never fetched. Nothing on the page
 * moves either way. WebGL 2 is there unless a test takes it away, so each fallback is the page's own choice.
 */
test.use({ liveAbacus: true, launchOptions: { args: [...WEBGL_ARGS] } });
test.describe.configure({ timeout: 120_000 });

/** Long enough for the live path to have fetched three.js several times over (it starts after load). */
const LIVE_PATH_GRACE_MS = 3000;

const still = (page: Page) => page.locator('[data-stage-visual="still"] img');
const figure = (page: Page) => page.locator(".abacus-figure");

const STILL_PATHS: Record<string, (page: Page) => Promise<void>> = {
  "reduced motion": async (page) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
  },
  "a low-end device": async (page) => {
    await page.addInitScript(() => {
      Object.defineProperty(navigator, "deviceMemory", { value: 1, configurable: true });
    });
  },
};

for (const [visitor, arrange] of Object.entries(STILL_PATHS)) {
  test(`${visitor} gets the still picture of 627, nothing shifting, and no canvas or three.js`, async ({ page }) => {
    await arrange(page);
    const threeDScripts = recordThreeDScripts(page);
    await page.goto("/");
    await waitForReady(page);

    await expect(still(page)).toBeVisible();
    await expect
      .poll(() => still(page).evaluate((image: HTMLImageElement) => image.complete && image.naturalWidth > 0))
      .toBe(true);
    const kind = page.viewportSize()!.width < 768 ? "phone" : "wide";
    const density = (await page.evaluate(() => window.devicePixelRatio)) > 1 ? 2 : 1;
    expect(await still(page).evaluate((image: HTMLImageElement) => image.currentSrc)).toMatch(
      new RegExp(`/images/hero/abacus-${kind}@${density}x\\.avif$`),
    );
    await expectAbacusShows(page, "627");
    await expect(page.locator('[data-stage-visual="svg"] svg:visible')).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Clear" })).toBeHidden();
    await expect(page.getByRole("spinbutton")).toHaveCount(0);

    await page.waitForTimeout(LIVE_PATH_GRACE_MS);
    // The Stars finale's 2D canvas is in every page, hidden where the finale cannot play (Phase 5d).
    await expect(page.locator("canvas:not(.stars-finale-canvas)")).toHaveCount(0);
    await expect(page.locator(".stars-finale-canvas")).toBeHidden();
    expect([...(await threeDScripts())]).toEqual([]);
    const { total, shifts } = await layoutShifts(page);
    expect(total, shifts.join("\n")).toBeLessThan(CLS_LIMIT);
  });
}

/** Starts recording requests for the still picture's files. Call before `goto`. */
function recordStillRequests(page: Page): string[] {
  const urls: string[] = [];
  page.on("request", (request) => {
    if (new URL(request.url()).pathname.startsWith("/images/hero/")) urls.push(request.url());
  });
  return urls;
}

/** The SVG abacus is on screen at `value`, and the readout agrees; no canvas, controls or still. */
async function expectSvgAbacusAt(page: Page, value: number): Promise<void> {
  await expect(page.locator(`${STAGE} [data-stage-visual="svg"] svg:visible`)).toHaveCount(1);
  await expect.poll(() => svgAbacusValue(page)).toBe(value);
  await expectAbacusShows(page, formatAbacusValue(value));
  await expect(still(page)).toBeHidden();
  await expect(page.locator(`${STAGE} canvas`)).toHaveCount(0);
  await expect(page.getByRole("spinbutton")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Clear" })).toBeHidden();
}

test("a browser without WebGL 2 keeps the SVG abacus, set to 627: no three.js, no still, nothing shifting", async ({ page }) => {
  await page.addInitScript(() => {
    delete (window as { WebGL2RenderingContext?: unknown }).WebGL2RenderingContext;
  });
  const threeDScripts = recordThreeDScripts(page);
  const stillRequests = recordStillRequests(page);
  await page.goto("/");
  await waitForReady(page);

  await expect(figure(page)).toHaveAttribute("data-webgl", "failed");
  await expectSvgAbacusAt(page, 627);

  await page.waitForTimeout(LIVE_PATH_GRACE_MS);
  expect([...(await threeDScripts())]).toEqual([]);
  expect(stillRequests).toEqual([]);
  const { total, shifts } = await layoutShifts(page);
  expect(total, shifts.join("\n")).toBeLessThan(CLS_LIMIT);
});

test("a browser whose WebGL fails on the way keeps the SVG abacus, set to 627: no still, nothing shifting", async ({ page }) => {
  await blockWebGLContexts(page);
  const stillRequests = recordStillRequests(page);
  await page.goto("/");
  await waitForReady(page);

  await expect(figure(page)).toHaveAttribute("data-webgl", "failed", { timeout: 30_000 });
  await expectSvgAbacusAt(page, 627);
  expect(stillRequests).toEqual([]);
  const { total, shifts } = await layoutShifts(page);
  expect(total, shifts.join("\n")).toBeLessThan(CLS_LIMIT);
});

test("keeps the SVG abacus at the visitor's own number when WebGL is lost", async ({ page, isMobile }) => {
  const stillRequests = recordStillRequests(page);
  await page.goto("/");
  await waitForAbacusSettled(page);
  // 627 → 622: the units rod's upper bead goes back up.
  await tapBead(page, isMobile, rodCountFor(page) - 1, { upper: true, lower: 2 }, { kind: "upper" });
  await expectAbacusShows(page, "622");
  await waitForAbacusSettled(page);

  await page.locator(`${STAGE} canvas`).evaluate((canvas: HTMLCanvasElement) => {
    canvas.getContext("webgl2")?.getExtension("WEBGL_lose_context")?.loseContext();
  });

  await expect(figure(page)).toHaveAttribute("data-webgl", "failed");
  await expectSvgAbacusAt(page, 622);
  expect(stillRequests).toEqual([]);
});

test("marks a low-end device before the first paint", async ({ page }) => {
  await STILL_PATHS["a low-end device"](page);
  await page.goto("/");

  await expect(page.locator("html")).toHaveAttribute(LOW_END_ATTRIBUTE, "");
});

test("the still capture page is not part of the production site", async ({ page }) => {
  const response = await page.goto("/dev/abacus-still");

  expect(response?.status()).toBe(404);
});
