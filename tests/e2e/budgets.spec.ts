import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures";
import { scrollNearJourney } from "./journey-helpers";

/**
 * Byte budgets for the home page (docs/PLAN.md, Phase 5 "Budgets at a glance"), measured on the
 * production build the suite runs against. `next start` compresses its responses with gzip, and
 * Resource Timing's `encodedBodySize` is the body as it came over the wire, so these are gzip bytes.
 * Measured once, at 375px on a returning visit (no loader): most parents visit on Android phones
 * (DESIGN.md §1). A KB here is 1,024 bytes.
 */

const KB = 1024;

/**
 * JS fetched before `load`. It measured 264.2 KB in 12 scripts before Phase 5 (310334b) and 261.3 KB
 * after 5a, which dropped SplitText (D9) and adds no client code. The target was 5a's measurement plus
 * the 0.8 KB that 5b's JourneyLoader island may add, 262.1 KB; the Journey's motion loads after
 * `load`. 6a measured 261.7 KB; 6b's second import in JourneyLoader (the home sections' chunk)
 * 262.08 KB; 6c's demo pill in FloatingActions 262.10 KB, 2 B under the target, and 262.09 KB once
 * its press was CSS. The cap is now D16's 262.6 KB (docs/PLAN.md, Phase 6), because the same commit
 * built twice differs by a few bytes: the module ids the bundler assigns change from build to build
 * (6b's commit gave 268,365 B and then 268,369 B), so a cap a few bytes away fails builds that change
 * nothing.
 */
const JS_BEFORE_LOAD_BUDGET = 262.6 * KB;

/**
 * The home document, HTML and its inline RSC payload together: 17.4 KB before Phase 5 (310334b) plus
 * the 14 KB the whole Journey may add (docs/PLAN.md, Phase 5 budgets); 5a measured 30.0 KB, 5d 29.5.
 * Phase 6 (D17) allows 37.0 KB, measured here with the placeholder sections showing (npm run
 * build:e2e): the stand-ins are the longest the sections will be before real content arrives.
 */
const HOME_DOCUMENT_BUDGET = 37.0 * KB;

/**
 * The Journey's motion layer (5b, and 5c's desktop scene): the scripts its JourneyLoader island asks
 * for once the page has loaded (docs/PLAN.md, D7). GSAP and Lenis load site-wide before `load`, so
 * this is Journey code alone. 5b used 3.6 KB of it.
 */
const JOURNEY_MOTION_BUDGET = 15 * KB;

/** The Stars finale's player (5d): a chunk of its own, asked for once Stars is within 2 screens. */
const STARS_PLAYER_BUDGET = 4 * KB;

/**
 * The home sections' lazy chunk (docs/PLAN.md Phase 6; 6b: the Flash Anzan game; 6c: the odometer
 * and the testimonial carousel's controls), its script and its stylesheet together. JourneyLoader
 * asks for it after `load`, once a [data-home-live] section is near, as "Why abacus" is from the top
 * of a phone.
 */
const HOME_LIVE_BUDGET = 10 * KB;

/** The files one `import()` asks for go out together: the chunk is what was requested within this of its script. */
const SAME_IMPORT_MS = 20;

/** `next start` leaves smaller responses uncompressed (the `compression` middleware's threshold). */
const COMPRESSION_THRESHOLD = 1 * KB;

interface Transfer {
  path: string;
  encoded: number;
  decoded: number;
}

interface HomeTransfers {
  document: Transfer;
  scriptsBeforeLoad: Transfer[];
}

/** What the home page fetched, read once `load` has finished. */
async function homeTransfers(page: Page): Promise<HomeTransfers> {
  await page.goto("/", { waitUntil: "load" });
  await page.waitForFunction(() => {
    const [navigation] = performance.getEntriesByType("navigation") as PerformanceNavigationTiming[];
    return navigation !== undefined && navigation.loadEventEnd > 0;
  });
  return page.evaluate(() => {
    const [navigation] = performance.getEntriesByType("navigation") as PerformanceNavigationTiming[];
    const transfer = (entry: PerformanceResourceTiming) => ({
      path: new URL(entry.name).pathname,
      encoded: entry.encodedBodySize,
      decoded: entry.decodedBodySize,
    });
    const scriptsBeforeLoad = (performance.getEntriesByType("resource") as PerformanceResourceTiming[])
      .filter((entry) => new URL(entry.name).pathname.endsWith(".js") && entry.responseEnd <= navigation.loadEventStart)
      .map(transfer);
    return { document: transfer(navigation), scriptsBeforeLoad };
  });
}

interface FetchedScript extends Transfer {
  afterLoad: boolean;
}

/**
 * Every script the home page fetched, once the network has been quiet for a while after `load`. The
 * Journey's motion starts once the Journey is within a screen, which a visitor at the top of the
 * page is not: `nearJourney` scrolls there, as a visitor does, and waits for it to arrive.
 */
async function scriptsFetched(page: Page, { nearJourney = false } = {}): Promise<FetchedScript[]> {
  await page.goto("/", { waitUntil: "networkidle" });
  if (nearJourney) {
    await scrollNearJourney(page);
    await expect(page.locator("#journey[data-live]"), "the Journey came alive").toBeAttached({ timeout: 10_000 });
    await page.waitForLoadState("networkidle");
  }
  return page.evaluate(() => {
    const [navigation] = performance.getEntriesByType("navigation") as PerformanceNavigationTiming[];
    return (performance.getEntriesByType("resource") as PerformanceResourceTiming[])
      .filter((entry) => new URL(entry.name).pathname.endsWith(".js"))
      .map((entry) => ({
        path: new URL(entry.name).pathname,
        encoded: entry.encodedBodySize,
        decoded: entry.decodedBodySize,
        afterLoad: entry.startTime >= navigation.loadEventStart,
      }));
  });
}

const kb = (bytes: number) => `${(bytes / KB).toFixed(1)} KB`;
const total = (transfers: Transfer[]) => transfers.reduce((sum, { encoded }) => sum + encoded, 0);

test.describe("home page byte budgets (375px, returning visit)", () => {
  test.skip(({ isMobile }) => !isMobile, "Measured once, on the phone project");

  test("JS fetched before load stays within budget", async ({ page }, testInfo) => {
    const { scriptsBeforeLoad } = await homeTransfers(page);
    const bytes = total(scriptsBeforeLoad);
    testInfo.annotations.push({
      type: "JS before load",
      description: `${kb(bytes)} gz in ${scriptsBeforeLoad.length} scripts: ${scriptsBeforeLoad
        .map(({ path, encoded }) => `${path.split("/").pop()} ${kb(encoded)}`)
        .join(", ")}`,
    });

    expect(scriptsBeforeLoad.length, "the page fetched no scripts before load").toBeGreaterThan(0);
    // Measured compressed, or the budget means nothing.
    for (const script of scriptsBeforeLoad.filter(({ decoded }) => decoded > COMPRESSION_THRESHOLD)) {
      expect(script.encoded, `${script.path} came uncompressed`).toBeLessThan(script.decoded);
    }
    expect(bytes, `JS before load is ${kb(bytes)} gz`).toBeLessThanOrEqual(JS_BEFORE_LOAD_BUDGET);
  });

  test("the home document stays within budget", async ({ page }, testInfo) => {
    const { document } = await homeTransfers(page);
    testInfo.annotations.push({ type: "home document", description: `${kb(document.encoded)} gz (${kb(document.decoded)} raw)` });

    expect(document.encoded, "the document came uncompressed").toBeLessThan(document.decoded);
    expect(document.encoded, `the home document is ${kb(document.encoded)} gz`).toBeLessThanOrEqual(HOME_DOCUMENT_BUDGET);
  });

  test("the Journey's motion arrives after load, within its own budget", async ({ page }, testInfo) => {
    // With reduced motion the Journey stays as the server drew it and never asks for its motion, so
    // what a visit with motion fetches on top of that is the Journey's.
    await page.emulateMedia({ reducedMotion: "reduce" });
    const without = new Set((await scriptsFetched(page)).map(({ path }) => path));
    await page.emulateMedia({ reducedMotion: "no-preference" });
    const withMotion = await scriptsFetched(page, { nearJourney: true });

    const journey = withMotion.filter(({ path }) => !without.has(path));
    const bytes = total(journey);
    testInfo.annotations.push({
      type: "Journey motion",
      description: `${kb(bytes)} gz in ${journey.length} scripts: ${journey
        .map(({ path, encoded, decoded }) => `${path.split("/").pop()} ${kb(encoded)} (${kb(decoded)} raw)`)
        .join(", ")}`,
    });

    expect(journey.length, "the Journey fetched no motion").toBeGreaterThan(0);
    for (const script of journey) expect(script.afterLoad, `${script.path} came before load`).toBe(true);
    expect(bytes, `the Journey's motion is ${kb(bytes)} gz`).toBeLessThanOrEqual(JOURNEY_MOTION_BUDGET);
  });

  test("the Stars finale's player arrives only once Stars is near, within its own budget", async ({ page }, testInfo) => {
    // Everything the page fetches up to the Journey, its motion included; then what Stars adds.
    const atTop = new Set((await scriptsFetched(page, { nearJourney: true })).map(({ path }) => path));
    await page.evaluate(() => document.getElementById("stars")?.scrollIntoView());
    await expect(page.locator("#stars canvas[data-picture]"), "the finale drew a picture").toBeAttached({ timeout: 15_000 });
    const scripts = await page.evaluate(() =>
      (performance.getEntriesByType("resource") as PerformanceResourceTiming[])
        .filter((entry) => new URL(entry.name).pathname.endsWith(".js"))
        .map((entry) => ({ path: new URL(entry.name).pathname, encoded: entry.encodedBodySize, decoded: entry.decodedBodySize })),
    );

    const player = scripts.filter(({ path }) => !atTop.has(path));
    const bytes = total(player);
    testInfo.annotations.push({
      type: "Stars player",
      description: `${kb(bytes)} gz in ${player.length} scripts: ${player
        .map(({ path, encoded, decoded }) => `${path.split("/").pop()} ${kb(encoded)} (${kb(decoded)} raw)`)
        .join(", ")}`,
    });
    expect(player.length, "Stars fetched no player of its own").toBeGreaterThan(0);
    expect(bytes, `the Stars player is ${kb(bytes)} gz`).toBeLessThanOrEqual(STARS_PLAYER_BUDGET);
  });

  test("the home sections' chunk arrives after load, within its own budget", async ({ page }, testInfo) => {
    await page.goto("/", { waitUntil: "load" });
    await expect(page.locator(".flash-stage[data-ready]"), "the game took the sample's place").toBeAttached({ timeout: 15_000 });
    await page.waitForLoadState("networkidle");
    const afterLoad = await page.evaluate(() => {
      const [navigation] = performance.getEntriesByType("navigation") as PerformanceNavigationTiming[];
      return (performance.getEntriesByType("resource") as PerformanceResourceTiming[])
        .filter((entry) => /\.(js|css)$/.test(new URL(entry.name).pathname) && entry.startTime >= navigation.loadEventStart)
        .map((entry) => ({ path: new URL(entry.name).pathname, encoded: entry.encodedBodySize, decoded: entry.decodedBodySize, start: entry.startTime }));
    });
    // Other scripts load after `load` too (motion's features): the chunk is the script that carries the game, and what came with it.
    const scripts = afterLoad.filter(({ path }) => path.endsWith(".js"));
    const bodies = await Promise.all(scripts.map(async ({ path }) => (await page.request.get(path)).text()));
    const game = scripts.find((_, index) => bodies[index].includes("flash-answer-hint"));
    if (!game) throw new Error(`No script after load carries the game: ${afterLoad.map(({ path }) => path).join(", ")}`);
    const chunk = afterLoad.filter(({ start }) => Math.abs(start - game.start) <= SAME_IMPORT_MS);
    const bytes = total(chunk);
    testInfo.annotations.push({
      type: "home sections' chunk",
      description: `${kb(bytes)} gz in ${chunk.length} files: ${chunk
        .map(({ path, encoded, decoded }) => `${path.split("/").pop()} ${kb(encoded)} (${kb(decoded)} raw)`)
        .join(", ")}`,
    });

    expect(chunk.some(({ path }) => path.endsWith(".css")), "its stylesheet comes with it, after load, not in the page's head").toBe(true);
    expect(bytes, `the home sections' chunk is ${kb(bytes)} gz`).toBeLessThanOrEqual(HOME_LIVE_BUDGET);
  });
});
