import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import type { Page } from "@playwright/test";
import { fitScale, PHONE_RODS } from "../../src/lib/abacus/framing";
import { ABACUS_LAYOUT } from "../../src/lib/abacus/layout";
import { LOW_END_ATTRIBUTE } from "../../src/lib/device/device-script";
import { STAGE, waitForAbacusSettled } from "./abacus-helpers";
import { WEBGL_ARGS } from "./chromium-args";
import { expect, test } from "./fixtures";
import { CLS_LIMIT, layoutShifts, waitForReady, waitForSublineSettled } from "./helpers";

/**
 * The home hero (docs/PLAN.md, Phase 4) against a production build, with the live 3D abacus as
 * visitors get it: LCP, CLS and layout. The abacus's own behaviour is in hero-live.spec.ts, and what
 * visitors without 3D get in hero-fallbacks.spec.ts.
 */
test.use({ liveAbacus: true, launchOptions: { args: [...WEBGL_ARGS] } });
test.describe.configure({ timeout: 120_000 });

const SCRIPT_CHUNKS = "**/_next/static/**/*.js";
const PRIMARY_CTA = { name: "Book a free demo" } as const;
const SECONDARY_CTA = { name: "See the journey" } as const;
const SMALL_PHONE = { width: 360, height: 640 } as const;
/** Where the page is split for the slow-network test: the abacus readout, late in the hero's markup. */
const READOUT_MARKUP = 'id="hero-abacus-readout"';
/** Long enough for the stylesheet to load and Chrome to paint the first part, if it is allowed to. */
const PART_PAUSE_MS = 1000;
/** A proxy must not pass these on: they describe the connection, or a body that the proxy re-encodes. */
const HOP_HEADERS = new Set(["host", "connection", "keep-alive", "accept-encoding", "content-encoding", "content-length", "transfer-encoding"]);

interface SplitServer {
  url: string;
  /** How many HTML pages were sent in two parts (each needs the marker). */
  splitCount: () => number;
  close: () => Promise<void>;
}

/**
 * Serves the site from `upstream`, but sends each HTML page in two parts with a pause between them,
 * split just before the element whose markup holds `marker`: what a slow network does to a long page.
 * A request it cannot relay drops its connection at once, so the test fails fast rather than waits.
 */
async function serveHtmlInTwoParts(upstream: string | undefined, marker: string, pauseMs: number): Promise<SplitServer> {
  if (!upstream) throw new Error("serveHtmlInTwoParts needs the site's address (Playwright's baseURL).");
  let splits = 0;
  const relay = async (request: IncomingMessage, response: ServerResponse) => {
    const headers = Object.fromEntries(
      Object.entries(request.headers).filter(
        (entry): entry is [string, string] => !HOP_HEADERS.has(entry[0]) && typeof entry[1] === "string",
      ),
    );
    const answer = await fetch(new URL(request.url ?? "/", upstream), { headers, redirect: "manual" });
    const passed: Record<string, string> = {};
    answer.headers.forEach((value, name) => {
      if (!HOP_HEADERS.has(name)) passed[name] = value;
    });
    response.writeHead(answer.status, passed);
    const html = answer.headers.get("content-type")?.startsWith("text/html") ? await answer.text() : null;
    const at = html === null ? -1 : html.lastIndexOf("<", html.indexOf(marker));
    if (html === null || at <= 0) {
      response.end(html ?? Buffer.from(await answer.arrayBuffer()));
      return;
    }
    splits += 1;
    response.write(html.slice(0, at));
    setTimeout(() => response.end(html.slice(at)), pauseMs);
  };
  const server = createServer((request, response) => {
    relay(request, response).catch((error: unknown) => response.destroy(error instanceof Error ? error : undefined));
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address() as AddressInfo;
  return {
    url: `http://127.0.0.1:${port}/`,
    splitCount: () => splits,
    close: () =>
      new Promise((resolve) => {
        server.closeAllConnections();
        server.close(() => resolve());
      }),
  };
}

/** The hero section: the footer has a "Book a free demo" link too. */
const hero = (page: Page) => page.getByRole("region", { name: "Maths feels like magic." });

interface LcpReport {
  tag: string;
  text: string;
  size: number;
}

/** The page's LCP element so far: the last largest-contentful-paint entry. */
function largestContentfulPaint(page: Page): Promise<LcpReport> {
  return page.evaluate(
    () =>
      new Promise<LcpReport>((resolve) => {
        new PerformanceObserver((list, observer) => {
          const last = list.getEntries().at(-1) as LargestContentfulPaint;
          observer.disconnect();
          resolve({
            tag: last.element?.tagName ?? "(removed)",
            text: (last.element?.textContent ?? "").trim().slice(0, 60),
            size: last.size,
          });
        }).observe({ type: "largest-contentful-paint", buffered: true });
      }),
  );
}

test.describe("hero LCP and CLS, returning visit", () => {
  test("the H1 is the LCP element", async ({ page }) => {
    await page.goto("/");
    await waitForReady(page);
    await waitForSublineSettled(page);

    const lcp = await largestContentfulPaint(page);
    expect(lcp, JSON.stringify(lcp)).toMatchObject({ tag: "H1", text: "Maths feels like magic." });
  });

  test("nothing shifts as the hero settles, the 3D abacus and its intro included", async ({ page }) => {
    await page.goto("/");
    await waitForReady(page);
    await waitForSublineSettled(page);
    await waitForAbacusSettled(page);

    const { total, shifts } = await layoutShifts(page);
    expect(total, shifts.join("\n")).toBeLessThan(CLS_LIMIT);
  });

  test("a page that arrives in parts never paints half the hero, so nothing shifts as the rest arrives", async ({
    page,
    baseURL,
  }) => {
    // Chrome paints what it has parsed whenever its parser waits for the network or yields (a slow
    // CPU). Part-way through the hero, the readout arriving after that paint would move the
    // vertically centred abacus column and the lettering.
    const split = await serveHtmlInTwoParts(baseURL, READOUT_MARKUP, PART_PAUSE_MS);
    try {
      await page.goto(split.url);
      await waitForReady(page);

      expect(split.splitCount(), "the page came in two parts, split before the readout").toBe(1);
      const firstPaint = () =>
        page.evaluate(() => performance.getEntriesByName("first-contentful-paint")[0]?.startTime ?? 0);
      // Chrome records the first paint once its frame is on the screen: on a busy machine, after the
      // page is hydrated and its fonts are ready.
      await expect.poll(firstPaint, { message: "Chrome records the first paint" }).toBeGreaterThan(0);
      expect(await firstPaint(), "the first paint waited for the rest of the hero").toBeGreaterThanOrEqual(PART_PAUSE_MS);
      const { total, shifts } = await layoutShifts(page);
      expect(total, shifts.join("\n")).toBeLessThan(CLS_LIMIT);
    } finally {
      await split.close();
    }
  });
});

test.describe("hero LCP and CLS, first visit (under the loader)", () => {
  test.use({ firstVisit: true });

  test("the H1 is still the LCP element, and nothing shifts", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("html")).toHaveAttribute("data-loader", "done", { timeout: 8000 });
    await waitForSublineSettled(page);

    const lcp = await largestContentfulPaint(page);
    expect(lcp, JSON.stringify(lcp)).toMatchObject({ tag: "H1", text: "Maths feels like magic." });
    const { total, shifts } = await layoutShifts(page);
    expect(total, shifts.join("\n")).toBeLessThan(CLS_LIMIT);
  });
});

test.describe("hero layout", () => {
  test("the H1 is in its final pose at the first paint, with no mask rise", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.route(SCRIPT_CHUNKS, (route) => route.abort());
    await page.goto("/");

    const pose = await page.locator("h1").evaluate((h1) => {
      const style = getComputedStyle(h1);
      return { opacity: style.opacity, transform: style.transform, clipPath: style.clipPath };
    });
    expect(pose).toEqual({ opacity: "1", transform: "none", clipPath: "none" });
  });

  test("never scrolls sideways, even with the giant lettering", async ({ page }) => {
    await page.goto("/");
    await waitForReady(page);

    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  });

  test("paints a 5-rod abacus on phones and a 9-rod one from 768px, at 0 until the 3D one takes over", async ({ page }) => {
    // The first paint, as it stays when no script runs: the server's SVG placeholder.
    await page.route(SCRIPT_CHUNKS, (route) => route.abort());
    await page.goto("/");
    const width = page.viewportSize()!.width;

    const beads = page.locator('[data-stage-visual="svg"] svg:visible use[data-bead]');
    await expect(beads).toHaveCount((width < 768 ? 5 : 9) * 5);
    await expect(page.getByRole("figure", { name: "The abacus shows 0" })).toBeVisible();
  });

  test("keeps the readout clear of the giant lettering's second word at every width", async ({ page, isMobile }) => {
    const sizes = isMobile
      ? [SMALL_PHONE, { width: 375, height: 812 }, { width: 412, height: 915 }]
      : [
          { width: 768, height: 1024 },
          { width: 1024, height: 768 },
          { width: 1280, height: 800 },
          { width: 1440, height: 900 },
          { width: 1920, height: 1080 },
        ];
    for (const size of sizes) {
      await page.setViewportSize(size);
      await page.goto("/");
      await waitForReady(page);

      const gap = await page.evaluate(() => {
        const minds = document.querySelectorAll(".hero-lettering path")[1].getBoundingClientRect();
        const readout = document.getElementById("hero-abacus-readout")!.getBoundingClientRect();
        return readout.top - minds.bottom;
      });
      expect(gap, `${size.width}×${size.height}`).toBeGreaterThanOrEqual(0);
    }
  });

  test("keeps the giant lettering out of the accessibility tree", async ({ page }) => {
    await page.goto("/");

    const hidden = await page
      .locator(".hero-lettering")
      .evaluate((svg) => svg.closest('[aria-hidden="true"]') !== null);
    expect(hidden).toBe(true);
  });

  test("sends 'Book a free demo' to the contact page and 'See the journey' down to #journey", async ({ page }) => {
    await page.goto("/");
    await waitForReady(page);
    await expect(hero(page).getByRole("link", PRIMARY_CTA)).toHaveAttribute("href", "/contact#book-demo");

    await hero(page).getByRole("link", SECONDARY_CTA).click();
    await expect(page.getByRole("heading", { name: "From the ground to the stars" })).toBeInViewport();
  });
});

test.describe("hero on phones", () => {
  test.beforeEach(({ isMobile }) => {
    test.skip(!isMobile, "The stacked phone layout.");
  });

  test("puts both CTAs, primary first, in the bottom third of a 375×812 screen", async ({ page }) => {
    await page.goto("/");
    await waitForReady(page);
    const viewport = page.viewportSize()!;

    const primary = (await hero(page).getByRole("link", PRIMARY_CTA).boundingBox())!;
    const secondary = (await hero(page).getByRole("link", SECONDARY_CTA).boundingBox())!;
    expect(primary.y).toBeGreaterThanOrEqual((viewport.height * 2) / 3);
    expect(primary.y + primary.height).toBeLessThanOrEqual(viewport.height);
    expect(secondary.y).toBeGreaterThan(primary.y);
    expect(primary.width).toBeGreaterThan(viewport.width * 0.8);
  });

  test("keeps every bead's tap slice at least 24px tall, and the readout on screen, down to 320px wide", async ({
    page,
  }) => {
    for (const size of [{ width: 320, height: 568 }, SMALL_PHONE, { width: 375, height: 667 }]) {
      await page.setViewportSize(size);
      await page.goto("/");
      await waitForReady(page);

      // A tap slice is one bead tall: a bead's height at the drawing's scale (WCAG 2.5.8 wants 24px).
      const stage = (await page.locator(STAGE).boundingBox())!;
      const slice = ABACUS_LAYOUT.beadHeight * fitScale(stage.width, stage.height, PHONE_RODS);
      expect(slice, `${size.width}×${size.height}`).toBeGreaterThanOrEqual(24);

      const readout = await page.evaluate(() =>
        [...document.querySelectorAll("#hero-abacus-readout p > span")].map((span) => {
          const box = span.getBoundingClientRect();
          return { left: box.left, right: box.right };
        }),
      );
      for (const part of readout) {
        expect(part.left, `${size.width}×${size.height}`).toBeGreaterThanOrEqual(0);
        expect(part.right, `${size.width}×${size.height}`).toBeLessThanOrEqual(size.width);
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(size.width);
    }
  });

  test("keeps the primary CTA fully on screen without scrolling at 360×640", async ({ page }) => {
    await page.setViewportSize(SMALL_PHONE);
    await page.goto("/");
    await waitForReady(page);

    const primary = (await hero(page).getByRole("link", PRIMARY_CTA).boundingBox())!;
    expect(primary.y).toBeGreaterThanOrEqual(0);
    expect(primary.y + primary.height).toBeLessThanOrEqual(SMALL_PHONE.height);
  });
});

test.describe("device mark for the stage (set before the first paint)", () => {
  // A low-end device's mark and its still picture: hero-fallbacks.spec.ts.
  test("leaves a capable device unmarked", async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(navigator, "deviceMemory", { value: 8, configurable: true });
      Object.defineProperty(navigator, "hardwareConcurrency", { value: 8, configurable: true });
    });
    await page.goto("/");
    await waitForReady(page);

    await expect(page.locator("html")).not.toHaveAttribute(LOW_END_ATTRIBUTE);
  });
});
