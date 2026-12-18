import { expect, test, type Page } from "@playwright/test";

const WHEEL_DISTANCE = 800;

async function waitForFonts(page: Page): Promise<void> {
  await page.evaluate(() => document.fonts.ready.then(() => true));
}

async function wheelAndSample(page: Page, sampleAfterMs: number): Promise<number> {
  await page.mouse.move(700, 450);
  await page.mouse.wheel(0, WHEEL_DISTANCE);
  await page.waitForTimeout(sampleAfterMs);
  return page.evaluate(() => window.scrollY);
}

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
    // Lenis adds this class from a client effect, so it marks hydration as finished.
    await expect(page.locator("html")).toHaveClass(/\blenis\b/);
    await waitForFonts(page);
    expect(problems).toEqual([]);
  });
});

test.describe("smooth scroll and reduced motion", () => {
  test.beforeEach(({ isMobile }) => {
    test.skip(isMobile, "Wheel smoothing is a desktop behaviour; touch scrolling stays native.");
  });

  test("Lenis eases wheel scrolling when motion is allowed", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.goto("/");
    await expect(page.locator("html")).toHaveClass(/\blenis\b/);

    // Sample early: Lenis is still easing, while a native or reduced-motion scroll would be done.
    const earlyPosition = await wheelAndSample(page, 50);
    expect(earlyPosition).toBeLessThan(WHEEL_DISTANCE * 0.85);
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(WHEEL_DISTANCE * 0.95);
  });

  test("Lenis stops smoothing under reduced motion", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");

    const earlyPosition = await wheelAndSample(page, 150);
    expect(earlyPosition).toBeGreaterThanOrEqual(WHEEL_DISTANCE * 0.95);
  });
});

test.describe("GSAP and reduced motion", () => {
  test("scenes start offset with motion and settle instantly without it", async ({ page }) => {
    const beadTransform = () =>
      page.locator("[data-bead]").first().evaluate((el) => getComputedStyle(el).transform);

    // First prove GSAP runs at all, so the reduced-motion half below cannot pass vacuously.
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.goto("/");
    await expect.poll(beadTransform).not.toBe("none");

    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.reload();
    await expect.poll(beadTransform).toMatch(/^(none|matrix\(1, 0, 0, 1, 0, 0\))$/);
  });
});
