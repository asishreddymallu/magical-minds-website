import { expect, test } from "@playwright/test";
import { waitForFonts, waitForHydration, waitForReady } from "./helpers";

const WHEEL_DISTANCE = 800;
const FIRST_BEAD = "[data-bead]";
const NAVY_500 = "rgb(58, 70, 179)";
const GOLD = "rgb(255, 210, 63)";
/** The start pose of the demo beads: translateY(96px). */
const BEAD_START_POSE = "matrix(1, 0, 0, 1, 0, 96)";
const SCRIPT_CHUNKS = "**/_next/static/**/*.js";
/** Matches "no transform" and an identity matrix: the final pose of a bead. */
const FINAL_POSE = /^(none|matrix\(1, 0, 0, 1, 0, 0\))$/;
const BEAD_TRAVEL = 96;

async function wheelAndSample(page: import("@playwright/test").Page, sampleAfterMs: number) {
  await page.mouse.move(700, 450);
  await page.mouse.wheel(0, WHEEL_DISTANCE);
  await page.waitForTimeout(sampleAfterMs);
  return page.evaluate(() => window.scrollY);
}

const firstBeadTransform = (page: import("@playwright/test").Page) =>
  page.locator(FIRST_BEAD).first().evaluate((el) => getComputedStyle(el).transform);

/** Vertical offset (px) of every bead, read from its computed transform. */
const beadOffsets = (page: import("@playwright/test").Page) =>
  page.locator(FIRST_BEAD).evaluateAll((beads) =>
    beads.map((bead) => new DOMMatrix(getComputedStyle(bead).transform).m42),
  );

/** Scrolls so the motion demo's top edge or centre sits at `fraction` of the viewport height. */
const scrollFigure = (page: import("@playwright/test").Page, edge: "top" | "centre", fraction: number) =>
  page.evaluate(
    ([where, at]) => {
      const rect = document.querySelector('[data-testid="motion-check"]')!.getBoundingClientRect();
      const anchor = where === "top" ? rect.top : rect.top + rect.height / 2;
      window.scrollTo(0, window.scrollY + anchor - (at as number) * window.innerHeight);
    },
    [edge, fraction] as const,
  );

test.describe("design foundations", () => {
  test("loads the brand fonts for headings and body", async ({ page }) => {
    await page.goto("/");
    await waitForFonts(page);

    const headingFont = await page.locator("h1").evaluate((el) => getComputedStyle(el).fontFamily);
    const bodyFont = await page.locator("body").evaluate((el) => getComputedStyle(el).fontFamily);
    expect(headingFont).toMatch(/Outfit/);
    expect(bodyFont).toMatch(/Nunito Sans/);

    const loadedFamilies = await page.evaluate(() =>
      [...document.fonts].filter((face) => face.status === "loaded").map((face) => face.family),
    );
    expect(loadedFamilies.join(",")).toMatch(/Outfit/);
    expect(loadedFamilies.join(",")).toMatch(/Nunito Sans/);
  });

  test("never sets body text below 16px", async ({ page }) => {
    await page.goto("/");
    const size = await page.locator("body").evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
    expect(size).toBeGreaterThanOrEqual(16);
  });

  test("exposes the brand colour tokens as CSS variables", async ({ page }) => {
    await page.goto("/");
    const tokens = await page.evaluate(() => {
      const styles = getComputedStyle(document.documentElement);
      return ["gold", "navy-800", "ivory"].map((name) => styles.getPropertyValue(`--color-${name}`).trim());
    });
    expect(tokens).toEqual(["#ffd23f", "#0a0f6a", "#faf8f3"]);
  });

  test("points Login at the portal URL from the environment", async ({ page }) => {
    await page.goto("/");
    const portalUrl = process.env.NEXT_PUBLIC_PORTAL_URL;
    expect(portalUrl, "NEXT_PUBLIC_PORTAL_URL must be set (see .env.example)").toBeTruthy();
    await expect(page.getByRole("link", { name: "Login" }).first()).toHaveAttribute("href", portalUrl!);
  });

  test("renders without console errors or hydration warnings", async ({ page }) => {
    const problems: string[] = [];
    page.on("console", (message) => {
      if (message.type() === "error" || message.type() === "warning") problems.push(message.text());
    });
    page.on("pageerror", (error) => problems.push(error.message));

    await page.goto("/");
    await waitForReady(page);
    expect(problems).toEqual([]);
  });

  test("marks the page as hydrated once client effects have run", async ({ page }) => {
    await page.goto("/");
    await waitForHydration(page);
    await expect(page.locator("html")).toHaveClass(/\blenis\b/);
  });
});

test.describe("focus rings", () => {
  test("show the right colour the instant a control gets keyboard focus", async ({ page }) => {
    await page.goto("/");
    await waitForReady(page);
    const ringColour = () =>
      page.evaluate(() => getComputedStyle(document.activeElement as Element).outlineColor);

    // Sampled straight after focusing: a transitioned outline would still read the old colour.
    // One Tab puts the page in keyboard mode (so :focus-visible applies); the navbar now owns the
    // first Tab stops, so the controls under test are focused explicitly.
    await page.keyboard.press("Tab");
    await page.locator("main a").first().focus();
    expect(await ringColour()).toBe(NAVY_500);

    await page.locator('[data-surface="dark"] a').first().focus();
    expect(await ringColour()).toBe(GOLD);
  });
});

test.describe("smooth scroll and reduced motion", () => {
  test.beforeEach(({ isMobile }) => {
    test.skip(isMobile, "Wheel smoothing is a desktop behaviour; touch scrolling stays native.");
  });

  test("Lenis eases wheel scrolling when motion is allowed", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.goto("/");
    await waitForHydration(page);
    await expect(page.locator("html")).toHaveClass(/\blenis\b/);

    // Sample early: Lenis is still easing, while a native or reduced-motion scroll would be done.
    const earlyPosition = await wheelAndSample(page, 50);
    expect(earlyPosition).toBeLessThan(WHEEL_DISTANCE * 0.85);
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(WHEEL_DISTANCE * 0.95);
  });

  test("Lenis stops smoothing under reduced motion", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    await waitForHydration(page);

    const earlyPosition = await wheelAndSample(page, 150);
    expect(earlyPosition).toBeGreaterThanOrEqual(WHEEL_DISTANCE * 0.95);
  });
});

test.describe("reveal pattern (start pose in CSS)", () => {
  test("paints the start pose before any JavaScript runs", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.route(SCRIPT_CHUNKS, (route) => route.abort());
    await page.goto("/");

    await expect(page.locator("html")).not.toHaveAttribute("data-hydrated", "true");
    expect(await firstBeadTransform(page)).toBe(BEAD_START_POSE);
  });

  test("hydration keeps the start pose, so nothing snaps", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.route(SCRIPT_CHUNKS, (route) => route.abort());
    await page.goto("/");
    const beforeScripts = await firstBeadTransform(page);
    await page.unroute(SCRIPT_CHUNKS);

    await page.goto("/");
    await waitForHydration(page);
    expect(await firstBeadTransform(page)).toBe(beforeScripts);
  });

  test("GSAP animates the beads from the CSS start pose to the final pose as you scroll", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.goto("/");
    await waitForHydration(page);
    // Hydrated, but nothing has scrolled yet: GSAP must not have moved or reset the beads.
    expect(await firstBeadTransform(page)).toBe(BEAD_START_POSE);

    // Figure top at 60% of the viewport: the scrub is part-way, so some bead is in transit.
    await scrollFigure(page, "top", 0.6);
    await expect.poll(async () => (await beadOffsets(page)).some((y) => y > 0 && y < BEAD_TRAVEL)).toBe(true);

    // Figure centre at 30%: past the end of the scrub, so every bead has settled.
    await scrollFigure(page, "centre", 0.3);
    await expect.poll(() => firstBeadTransform(page)).toMatch(FINAL_POSE);
    expect(await beadOffsets(page)).toEqual(Array(await page.locator(FIRST_BEAD).count()).fill(0));
  });

  test("reduced motion stays on the final pose after hydration", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    await waitForHydration(page);
    expect(await firstBeadTransform(page)).toMatch(FINAL_POSE);
    await scrollFigure(page, "top", 0.6);
    expect(await firstBeadTransform(page)).toMatch(FINAL_POSE);
  });

  test("reduced motion gets the final pose from the first paint", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.route(SCRIPT_CHUNKS, (route) => route.abort());
    await page.goto("/");
    expect(await firstBeadTransform(page)).toMatch(FINAL_POSE);
  });
});

test.describe("reveal pattern without JavaScript", () => {
  test.use({ javaScriptEnabled: false });

  test("visitors without scripts see the final pose", async ({ page }) => {
    await page.goto("/");
    expect(await firstBeadTransform(page)).toMatch(FINAL_POSE);
  });
});
