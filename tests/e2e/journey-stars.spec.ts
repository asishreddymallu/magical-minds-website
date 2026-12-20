import type { Page } from "@playwright/test";
import { JOURNEY_ID, STARS_ID } from "../../src/content/journey";
import { FRAME_SETS, PICTURE_COUNT, posterSource } from "../../src/lib/journey/frames";
import { recordConsoleProblems } from "./abacus-helpers";
import { expect, test } from "./fixtures";
import { CLS_LIMIT, layoutShifts, waitForFonts, waitForReady } from "./helpers";
import { restScrollY, scrollGradually, scrollToTopOf, scrollToY, startTheMotion } from "./journey-helpers";

/**
 * The Stars finale (docs/PLAN.md, Phase 5d): pre-rendered frames played on a 2D canvas as the visitor
 * scrolls (live/stars-finale.ts, stars-player.ts), or a poster of the last frame for everyone else.
 * That the page keeps one WebGL context with the finale playing is in hero-live.spec.ts, which runs
 * the live 3D hero.
 */

/** #journey carries it once every level is set up (JourneyLive.tsx). */
const LIVE = `#${JOURNEY_ID}[data-live]`;
const FRAMES = "/images/journey/stars/";
const FINALE = `#${STARS_ID} .stars-finale`;
const CANVAS = `${FINALE} canvas`;
const POSTER = `${FINALE} img`;
const LAST_PICTURE = String(PICTURE_COUNT - 1);
const WIDE_POSTER = posterSource(FRAME_SETS.wide.size, "avif");
/** Long enough for the player to have asked for frames several times over. */
const GRACE_MS = 1500;
const LONG_TASK_MS = 50;
const PICTURE_TIMEOUT = { timeout: 15_000 };

const waitForLive = (page: Page) => expect(page.locator(LIVE)).toBeAttached({ timeout: 10_000 });
/** The picture the player last drew. */
const drawn = (page: Page) => page.locator(CANVAS).getAttribute("data-picture");

/** Every frame and poster the page asks for from now on, by path, in order. */
function recordFrames(page: Page): string[] {
  const paths: string[] = [];
  page.on("request", (request) => {
    const { pathname } = new URL(request.url());
    if (pathname.startsWith(FRAMES)) paths.push(pathname);
  });
  return paths;
}

/** What the Stars answer's veil shows: '"?"' while veiled, "none" once the answer shows (level-effects.ts). */
const veil = (page: Page) => page.locator(`#${STARS_ID} [data-answer]`).evaluate((answer) => getComputedStyle(answer, "::after").content);

/** Scrolls on until the Stars level's foot is three quarters of a screen above the screen's: the finale has played. */
async function scrollThroughFinale(page: Page): Promise<void> {
  const height = page.viewportSize()!.height;
  await scrollGradually(page, (await restScrollY(page, STARS_ID)) + Math.round(height * 0.75));
}

test.describe("loading", () => {
  test("asks for no frame until Stars is within 2 screens, then for the first picture first", async ({ page }) => {
    const frames = recordFrames(page);
    await page.goto("/");
    await waitForReady(page);
    await scrollToTopOf(page, JOURNEY_ID);
    await waitForLive(page);
    const { starsTop, screen } = await page.evaluate(
      (id) => ({ starsTop: document.getElementById(id)!.getBoundingClientRect().top + window.scrollY, screen: window.innerHeight }),
      STARS_ID,
    );

    // The level's top 2.5 screens below the screen, then 1.5.
    await scrollToY(page, Math.round(starsTop - 3.5 * screen));
    await page.waitForTimeout(GRACE_MS);
    expect(frames).toEqual([]);
    await scrollToY(page, Math.round(starsTop - 2.5 * screen));
    await expect.poll(() => frames.length).toBeGreaterThan(0);
    expect(frames[0]).toMatch(/\/00\.avif$/);
  });

  test("on a landing at /#stars asks for its own set at once, ends on the wide poster and shows the first picture, nothing shifting", async ({ page }) => {
    const problems = recordConsoleProblems(page);
    const frames = recordFrames(page);
    await page.goto(`/#${STARS_ID}`);

    await expect(page.locator(CANVAS)).toBeVisible();
    await expect.poll(() => drawn(page), PICTURE_TIMEOUT).toBe("0");
    await expect.poll(() => frames.includes(WIDE_POSTER), PICTURE_TIMEOUT).toBe(true);
    const set = page.viewportSize()!.width < 768 ? FRAME_SETS.phone.size : FRAME_SETS.wide.size;
    expect(frames.filter((path) => path !== WIDE_POSTER && !path.startsWith(`${FRAMES}${set}/`))).toEqual([]);
    const { total, shifts } = await layoutShifts(page);
    expect(total, shifts.join("\n")).toBeLessThan(CLS_LIMIT);
    expect(problems).toEqual([]);
  });

  test("lands from the night toggle on the moon, the Stars heading and the finale's first picture", async ({ page }) => {
    await page.goto("/");
    await waitForReady(page);

    await page.getByRole("button", { name: "Jump to the night sky" }).click();
    await expect(page.getByRole("button", { name: "Back to daylight" })).toBeVisible({ timeout: 5000 });
    await expect(page.locator(`#${STARS_ID}`).getByRole("heading", { level: 3, name: "Stars" })).toBeInViewport();
    await expect.poll(() => drawn(page), PICTURE_TIMEOUT).toBe("0");
    await expect(page.locator(CANVAS)).toBeInViewport();
  });

  test("keeps the square a size to see on a short screen, as at 400% zoom: the column's width, up to 20rem", async ({ page }) => {
    // A 1280×800 window at 400%.
    await page.setViewportSize({ width: 320, height: 200 });
    await page.goto(`/#${STARS_ID}`);

    const { side, column } = await page.locator(FINALE).evaluate((finale) => ({
      side: finale.querySelector(".stars-finale-frame")!.getBoundingClientRect().width,
      column: finale.getBoundingClientRect().width,
    }));
    expect(side).toBeGreaterThanOrEqual(Math.min(column, 320) - 0.5);
  });

  test("the finale's renderer page is not part of the production site", async ({ page }) => {
    const response = await page.goto("/dev/stars-frames");

    expect(response?.status()).toBe(404);
  });
});

/**
 * The poster shows, loaded as AVIF and never stretched (as many pixels as the screen gives it, or
 * more), the canvas never does, and no frame is asked for.
 */
async function expectPosterOnly(page: Page, frames: string[]): Promise<void> {
  const poster = page.locator(POSTER);
  await poster.scrollIntoViewIfNeeded();
  await expect(poster).toBeVisible();
  await expect(page.locator(CANVAS)).toBeHidden();
  await expect.poll(() => poster.evaluate((image: HTMLImageElement) => image.complete && image.naturalWidth > 0)).toBe(true);
  const { source, covers } = await poster.evaluate((image: HTMLImageElement) => ({
    source: new URL(image.currentSrc).pathname,
    covers: Math.round(image.getBoundingClientRect().width * window.devicePixelRatio),
  }));
  expect(source).toMatch(/\/poster-(540|1080)\.avif$/);
  // Its pixels a side are in its name: naturalWidth is the size srcset corrects for density.
  const picture = Number(/poster-(\d+)\./.exec(source)?.[1]);
  expect(picture, "the poster's pixels a side, against the device pixels it covers").toBeGreaterThanOrEqual(covers);
  await page.waitForTimeout(GRACE_MS);
  expect(frames.filter((path) => !/\/poster-(540|1080)\.avif$/.test(path))).toEqual([]);
}

const POSTER_PATHS: Record<string, (page: Page) => Promise<void>> = {
  "reduced motion": (page) => page.emulateMedia({ reducedMotion: "reduce" }),
  "a low-end device": async (page) => {
    await page.addInitScript(() => {
      Object.defineProperty(navigator, "deviceMemory", { value: 1, configurable: true });
    });
  },
  "Save-Data": async (page) => {
    await page.addInitScript(() => {
      Object.defineProperty(navigator, "connection", { value: { saveData: true }, configurable: true });
    });
  },
};

test.describe("the poster", () => {
  for (const [visitor, arrange] of Object.entries(POSTER_PATHS)) {
    test(`is all ${visitor} gets`, async ({ page }) => {
      await arrange(page);
      const frames = recordFrames(page);
      await page.goto(`/#${STARS_ID}`);
      await waitForReady(page);
      await expectPosterOnly(page, frames);
    });
  }

  test("takes over when a frame does not load", async ({ page }) => {
    await page.route(`**${FRAMES}*/30.avif`, (route) => route.fulfill({ status: 404 }));
    await page.goto(`/#${STARS_ID}`);

    await expect(page.locator(FINALE)).toHaveAttribute("data-poster", "", PICTURE_TIMEOUT);
    await expect(page.locator(POSTER)).toBeVisible();
    await expect(page.locator(CANVAS)).toBeHidden();
  });

  test("takes over, asking for no more frames, in a browser that cannot decode them", async ({ page }) => {
    const frames = recordFrames(page);
    await page.route(`**${FRAMES}*/00.avif`, (route) => route.fulfill({ status: 200, contentType: "image/avif", body: "not a picture" }));
    await page.goto(`/#${STARS_ID}`);

    await expect(page.locator(FINALE)).toHaveAttribute("data-poster", "", PICTURE_TIMEOUT);
    await expect(page.locator(POSTER)).toBeVisible();
    await page.waitForTimeout(GRACE_MS);
    expect(frames.filter((path) => !/\/poster-(540|1080)\.avif$/.test(path))).toEqual([expect.stringMatching(/\/00\.avif$/)]);
  });

  test.describe("without JavaScript", () => {
    test.use({ javaScriptEnabled: false });

    test("is all a visitor gets", async ({ page }) => {
      const frames = recordFrames(page);
      await page.goto(`/#${STARS_ID}`);
      await waitForFonts(page);
      await expectPosterOnly(page, frames);
    });
  });
});

/**
 * Scrolls through the finale 4px a frame, noting each picture the player draws on the way: slowly
 * enough to pass every picture even on phones, which play it over half a screen.
 */
async function picturesWhileScrolling(page: Page, y: number): Promise<number[]> {
  return page.evaluate(
    async ({ target, selector }) => {
      const step = 4;
      const canvas = document.querySelector<HTMLCanvasElement>(selector)!;
      const seen: number[] = [];
      const note = () => {
        const picture = canvas.dataset.picture;
        if (picture !== undefined && Number(picture) !== seen.at(-1)) seen.push(Number(picture));
      };
      const nextFrame = () => new Promise((resolve) => requestAnimationFrame(resolve));
      for (let at = window.scrollY; Math.abs(target - at) > step; at += Math.sign(target - at) * step) {
        window.scrollTo(0, at);
        await nextFrame();
        note();
      }
      window.scrollTo(0, target);
      for (let frame = 0; frame < 60; frame += 1) {
        await nextFrame();
        note();
      }
      return seen;
    },
    { target: y, selector: CANVAS },
  );
}

/** How far the canvas is from the wide poster drawn at its size, as a mean over every channel (0–255). */
function differenceFromPoster(page: Page): Promise<number> {
  return page.evaluate(
    async ({ selector, poster }) => {
      const canvas = document.querySelector<HTMLCanvasElement>(selector)!;
      const side = canvas.width;
      const blob = await (await fetch(poster)).blob();
      const bitmap = await createImageBitmap(blob, { resizeWidth: side, resizeHeight: side, resizeQuality: "high" });
      const reference = new OffscreenCanvas(side, side).getContext("2d")!;
      reference.drawImage(bitmap, 0, 0);
      const shown = canvas.getContext("2d")!.getImageData(0, 0, side, side).data;
      const expected = reference.getImageData(0, 0, side, side).data;
      let total = 0;
      for (let index = 0; index < shown.length; index += 4) {
        for (let channel = 0; channel < 3; channel += 1) total += Math.abs(shown[index + channel] - expected[index + channel]);
      }
      return total / (side * side * 3);
    },
    { selector: CANVAS, poster: WIDE_POSTER },
  );
}

test.describe("playing", () => {
  test("plays from its first picture to its last as the visitor scrolls through, ending on the poster's pixels", async ({ page }) => {
    test.setTimeout(90_000);
    await page.goto("/");
    await waitForReady(page);
    await scrollToTopOf(page, STARS_ID);
    await waitForLive(page);
    await expect.poll(() => drawn(page), PICTURE_TIMEOUT).toBe("0");

    const height = page.viewportSize()!.height;
    const seen = await picturesWhileScrolling(page, (await restScrollY(page, STARS_ID)) + Math.round(height * 0.75));
    expect(seen[0]).toBe(0);
    expect(new Set(seen).size, `pictures drawn on the way: ${seen.join(" ")}`).toBeGreaterThan(PICTURE_COUNT / 2);
    await expect.poll(() => drawn(page), PICTURE_TIMEOUT).toBe(LAST_PICTURE);
    expect(await differenceFromPoster(page)).toBeLessThan(1);
  });

  test("solves the Stars sum as the finale comes onto the screen, before it plays: the level rests without it", async ({ page }) => {
    await page.goto("/");
    await waitForReady(page);
    await startTheMotion(page);
    const rest = await page.evaluate(
      (finale) => Math.round(window.scrollY + document.querySelector(finale)!.getBoundingClientRect().top - window.innerHeight),
      FINALE,
    );
    await scrollGradually(page, rest - 40);
    expect(await veil(page), "just before the level rests").toBe('"?"');

    await scrollGradually(page, rest);
    await expect.poll(() => veil(page), { timeout: 2000 }).toBe("none");
    await expect.poll(() => drawn(page), PICTURE_TIMEOUT).toBe("0");
  });

  test("stops drawing off screen, and draws again where the visitor comes back to", async ({ page }) => {
    await page.goto(`/#${STARS_ID}`);
    await expect.poll(() => drawn(page), PICTURE_TIMEOUT).toBe("0");
    await scrollThroughFinale(page);
    await expect.poll(() => drawn(page), PICTURE_TIMEOUT).toBe(LAST_PICTURE);

    // Far above, the finale rests: back at the Stars level's top, it shows the start again.
    await scrollToTopOf(page, JOURNEY_ID);
    await page.waitForTimeout(GRACE_MS);
    expect(await drawn(page)).toBe(LAST_PICTURE);
    await scrollToTopOf(page, STARS_ID);
    await expect.poll(() => drawn(page), PICTURE_TIMEOUT).toBe("0");
  });
});

/** The long tasks (over 50ms) of a scroll through the finale and back. */
async function longTasksWhileScrubbing(page: Page, from: number, to: number): Promise<number[]> {
  await page.evaluate(() => {
    const tasks: number[] = [];
    (window as unknown as { longTasks: number[] }).longTasks = tasks;
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) tasks.push(Math.round(entry.duration));
    }).observe({ type: "longtask" });
  });
  await scrollGradually(page, to);
  await page.waitForTimeout(GRACE_MS);
  await scrollGradually(page, from);
  await page.waitForTimeout(GRACE_MS);
  const tasks = await page.evaluate(() => (window as unknown as { longTasks: number[] }).longTasks);
  return tasks.filter((duration) => duration > LONG_TASK_MS);
}

test("scrubs through the finale with the CPU 4× slower and no long task", async ({ page }, testInfo) => {
  test.setTimeout(120_000);
  await page.goto("/");
  await waitForReady(page);
  await scrollToTopOf(page, STARS_ID);
  await waitForLive(page);
  await expect.poll(() => drawn(page), PICTURE_TIMEOUT).toBe("0");
  // Every frame fetched, so what is measured is the scrub: decoding and drawing.
  await expect.poll(() => page.evaluate((path) => performance.getEntriesByType("resource").some((entry) => entry.name.endsWith(path)), WIDE_POSTER), PICTURE_TIMEOUT).toBe(true);
  await page.waitForLoadState("networkidle");
  const from = await page.evaluate(() => Math.round(window.scrollY));
  const height = page.viewportSize()!.height;
  const to = (await restScrollY(page, STARS_ID)) + Math.round(height * 0.75);

  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
  // A test that loses the CPU to the others running beside it shows a long task that is not the page's: the cleanest of two passes counts.
  const passes = [await longTasksWhileScrubbing(page, from, to)];
  if (passes[0].length > 0) passes.push(await longTasksWhileScrubbing(page, from, to));
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 1 });

  testInfo.annotations.push({ type: "long tasks per pass at 4× CPU (ms)", description: JSON.stringify(passes) });
  expect(passes.at(-1), "long tasks while scrubbing at 4× CPU (ms)").toEqual([]);
});
