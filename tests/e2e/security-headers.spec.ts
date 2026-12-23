import type { Page } from "@playwright/test";
import { INNER_PAGE_KEYS, LEGAL_PAGE_KEYS, PAGES } from "../../src/content/pages";
import { headerTargetFrom, securityHeaders } from "../../src/lib/security/headers";
import { cspViolationsOf, expect, test } from "./fixtures";
import { waitForReady } from "./helpers";

/**
 * Security headers and the Content Security Policy (docs/PLAN.md, Phase 8a).
 *
 * Every spec runs under the CSP guard in fixtures.ts, so the hero's 3D abacus, the Flash Anzan game,
 * the Journey and its Stars finale, the gallery's viewer, the mobile menu and the loader are each
 * checked by their own specs. This one checks the headers on every kind of response, opens every page
 * under the guard, and proves the guard catches what the policy blocks.
 */

const PUBLISHED_ONLY = process.env.E2E_CONTENT === "published";

/** A local build has no VERCEL_ENV: the production policy, without the preview toolbar. */
const EXPECTED = securityHeaders(headerTargetFrom({ NODE_ENV: "production" }));

/** An origin no test can reach: the policy blocks the request before it leaves. */
const OUTSIDE = "https://example.invalid";

const PAGE_PATHS = ["/", ...[...INNER_PAGE_KEYS, ...LEGAL_PAGE_KEYS].map((key) => PAGES[key].path)];

/** Scrolls to the foot of the page a half screen at a time, so lazy sections and chunks load. */
async function scrollThrough(page: Page): Promise<void> {
  await page.evaluate(async () => {
    const step = Math.max(200, Math.round(window.innerHeight / 2));
    for (let y = 0; y < document.documentElement.scrollHeight; y += step) {
      window.scrollTo(0, y);
      await new Promise((resolve) => setTimeout(resolve, 40));
    }
  });
}

test.describe("security headers", () => {
  test.beforeEach(({ browserName }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop-1440" || browserName !== "chromium", "Headers do not depend on the screen");
  });

  test("every kind of response carries the full set, and no X-Powered-By", async ({ page, request }) => {
    await page.goto("/");
    const script = await page.locator("script[src^='/_next/static/']").first().getAttribute("src");
    const ogImage = await page.locator("meta[property='og:image']").first().getAttribute("content");
    expect(script).toBeTruthy();
    expect(ogImage).toBeTruthy();

    const paths = [
      ...PAGE_PATHS,
      "/no-such-page",
      "/robots.txt",
      "/sitemap.xml",
      "/icon.png",
      script as string,
      new URL(ogImage as string).pathname,
    ];
    for (const path of paths) {
      const response = await request.get(path, { maxRedirects: 0 });
      const headers = response.headers();
      for (const { key, value } of EXPECTED) {
        expect(headers[key.toLowerCase()], `${key} on ${path} (${response.status()})`).toBe(value);
      }
      expect(headers["x-powered-by"], `X-Powered-By on ${path}`).toBeUndefined();
    }
  });
});

test.describe("the CSP on every page", () => {
  for (const path of PAGE_PATHS) {
    test(`${path} loads, hydrates and scrolls through with no violation`, async ({ page }) => {
      const response = await page.goto(path);
      test.skip(PUBLISHED_ONLY && response?.status() === 404, "Unpublished in production");
      await waitForReady(page);
      await scrollThrough(page);
      // Chunks asked for while scrolling, and Next's prefetches of the links now on screen.
      await page.waitForLoadState("networkidle");
      // The guard in fixtures.ts fails the test on any violation; this says so where it is read.
      expect(cspViolationsOf(page)).toEqual([]);
    });
  }
});

test.describe("the guard", () => {
  test.use({ allowCspViolations: true });

  test("catches an outside script, an outside request and an outside frame", async ({ page }) => {
    await page.goto("/about");
    await waitForReady(page);
    await page.evaluate((outside) => {
      const script = document.createElement("script");
      script.src = `${outside}/x.js`;
      document.head.append(script);
      void fetch(`${outside}/y`).catch(() => undefined);
      const frame = document.createElement("iframe");
      frame.src = `${outside}/z`;
      document.body.append(frame);
    }, OUTSIDE);

    await expect.poll(() => cspViolationsOf(page).join("\n")).toContain(`script-src-elem blocked ${OUTSIDE}/x.js`);
    await expect.poll(() => cspViolationsOf(page).join("\n")).toContain(`connect-src blocked ${OUTSIDE}/y`);
    // A blocked frame is reported by its origin only.
    await expect.poll(() => cspViolationsOf(page).join("\n")).toContain(`frame-src blocked ${OUTSIDE} `);
  });

  test("another site cannot put the site in a frame", async ({ page, baseURL }) => {
    await page.setContent(`<iframe src="${baseURL}/" width="800" height="600"></iframe>`);
    await expect.poll(() => cspViolationsOf(page).join("\n")).toContain("frame-ancestors 'none'");
    const frame = page.frames().find((candidate) => candidate !== page.mainFrame());
    expect(frame?.url()).not.toBe(`${baseURL}/`);
  });
});
