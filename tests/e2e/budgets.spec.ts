import type { Page } from "@playwright/test";
import { INNER_PAGE_KEYS, LEGAL_PAGE_KEYS, PAGES, type PageKey } from "../../src/content/pages";
import { fillForm, gzipBytes, phoneFor, scriptsSoFar, stubTurnstile, submitButton, waitForLive } from "./demo-form-helpers";
import { expect, test } from "./fixtures";
import { waitForReady } from "./helpers";
import { scrollNearJourney } from "./journey-helpers";

/**
 * Byte budgets for the home page (docs/PLAN.md, Phase 5 "Budgets at a glance") and the inner pages
 * (Phase 7, "Budgets"), measured on the production build the suite runs against. `next start` compresses its responses with gzip, and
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
 * nothing. 7a moved GSAP out of the shared layout into the home page's own HomeScrollBridge (D23) and
 * measured 262.41 KB: the same scripts, so the same cap. Its link previews are plain files in public/og:
 * `next/og` routes, or even static `opengraph-image.png` files, split the shared chunks further and
 * took the page to 263.4 KB (src/lib/seo/og-card.ts).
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
 * for once the page has loaded (docs/PLAN.md, D7). GSAP (on the home page, D23) and Lenis (site-wide)
 * load before `load`, so this is Journey code alone. 5b used 3.6 KB of it.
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

/**
 * JS fetched before `load` on each inner page (docs/PLAN.md, Phase 7): 202.68 KB in 10 scripts once
 * GSAP had left the shared layout (D23; 249.46 KB at 6c), plus 0.5 KB for the bundler's build-to-build
 * drift (D16). No inner page has a client component of its own yet; they share one set of scripts.
 */
const INNER_JS_BEFORE_LOAD_BUDGET = 203.2 * KB;

/**
 * The gallery's GalleryLoader island (7d): the one client component of an inner page, on /gallery alone.
 * It asks for the lightbox once the page has loaded, so all it adds before `load` is itself.
 */
const GALLERY_ISLAND_BUDGET = 0.8 * KB;

/** The gallery's lightbox (7d), its script and its stylesheet together, asked for after `load`. */
const LIGHTBOX_BUDGET = 6 * KB;

/** The booking form's island (8c): the one client component of /contact, while the form is open (docs/PLAN.md, Phase 8 budgets). */
const CONTACT_ISLAND_BUDGET = 3 * KB;

/** The form's lazy chunk (8c): its schema and the code that loads Turnstile, asked for on the first focus or tap in the form. */
const FORM_LIVE_BUDGET = 6 * KB;

/** The thank-you's star burst (8c), asked for once a request has gone through. */
const BURST_BUDGET = 2 * KB;

/** The form is open in the placeholder build (npm run build:e2e), and closed in a production build without its settings. */
const FORM_OPEN = process.env.E2E_CONTENT !== "published";

/**
 * An inner page's document, HTML and inline RSC payload together (docs/PLAN.md, Phase 7). Programs, with its
 * eight level rows, gets more from 7b; the FAQ gets 18 KB, since the academy's real answers will be longer than
 * the drafts' (7c); /contact gets 17 KB once it carries the booking form and its words (8c, D48).
 */
const INNER_DOCUMENT_BUDGET: Record<(typeof INNER_PAGE_KEYS)[number] | (typeof LEGAL_PAGE_KEYS)[number], number> = {
  about: 15 * KB,
  programs: 30 * KB,
  competitions: 15 * KB,
  gallery: 15 * KB,
  faq: 18 * KB,
  contact: 17 * KB,
  privacy: 15 * KB,
  terms: 15 * KB,
};

/** The files one `import()` asks for go out together: the chunk is what was requested within this of its script. */
const SAME_IMPORT_MS = 20;

/** `next start` leaves smaller responses uncompressed (the `compression` middleware's threshold). */
const COMPRESSION_THRESHOLD = 1 * KB;

interface Transfer {
  path: string;
  encoded: number;
  decoded: number;
}

interface PageTransfers {
  document: Transfer;
  scriptsBeforeLoad: Transfer[];
  stylesheetsBeforeLoad: Transfer[];
}

/** What a page fetched, read once `load` has finished. */
async function transfersOf(page: Page, path: string): Promise<PageTransfers> {
  await page.goto(path, { waitUntil: "load" });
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
    const beforeLoad = (extension: string) =>
      (performance.getEntriesByType("resource") as PerformanceResourceTiming[])
        .filter((entry) => new URL(entry.name).pathname.endsWith(extension) && entry.responseEnd <= navigation.loadEventStart)
        .map(transfer);
    return { document: transfer(navigation), scriptsBeforeLoad: beforeLoad(".js"), stylesheetsBeforeLoad: beforeLoad(".css") };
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
const listed = (transfers: Transfer[]) => transfers.map(({ path, encoded }) => `${path.split("/").pop()} ${kb(encoded)}`).join(", ");

/** Measured compressed, or the budget means nothing. */
function expectCompressed(transfers: Transfer[]) {
  for (const transfer of transfers.filter(({ decoded }) => decoded > COMPRESSION_THRESHOLD)) {
    expect(transfer.encoded, `${transfer.path} came uncompressed`).toBeLessThan(transfer.decoded);
  }
}

/**
 * Every script /about fetches, before its load and after. Once a page has loaded, Next prefetches the
 * routes it links to, and /gallery and /contact link to the same ones: there those scripts come from the
 * cache before `load` (which the gallery's first row of photos holds back), or alongside a dynamic import
 * just after it. They are not the page's. Motion's layout projection, which the navbar's underline asks
 * for, is among them. A page's own dynamic imports are named by no prefetch.
 */
async function aboutScripts(page: Page): Promise<Set<string>> {
  await page.goto("/about", { waitUntil: "networkidle" });
  return new Set(
    await page.evaluate(() =>
      performance
        .getEntriesByType("resource")
        .map((entry) => new URL(entry.name).pathname)
        .filter((path) => path.endsWith(".js")),
    ),
  );
}

test.describe("home page byte budgets (375px, returning visit)", () => {
  test.skip(({ isMobile }) => !isMobile, "Measured once, on the phone project");

  test("JS fetched before load stays within budget", async ({ page }, testInfo) => {
    const { scriptsBeforeLoad } = await transfersOf(page, "/");
    const bytes = total(scriptsBeforeLoad);
    testInfo.annotations.push({ type: "JS before load", description: `${kb(bytes)} gz in ${scriptsBeforeLoad.length} scripts: ${listed(scriptsBeforeLoad)}` });

    expect(scriptsBeforeLoad.length, "the page fetched no scripts before load").toBeGreaterThan(0);
    expectCompressed(scriptsBeforeLoad);
    expect(bytes, `JS before load is ${kb(bytes)} gz`).toBeLessThanOrEqual(JS_BEFORE_LOAD_BUDGET);
  });

  test("the home document stays within budget", async ({ page }, testInfo) => {
    const { document } = await transfersOf(page, "/");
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

test.describe("inner page byte budgets (375px, returning visit)", () => {
  test.skip(({ isMobile }) => !isMobile, "Measured once, on the phone project");

  for (const key of [...INNER_PAGE_KEYS, ...LEGAL_PAGE_KEYS] as readonly PageKey[]) {
    const { path } = PAGES[key];
    const documentBudget = INNER_DOCUMENT_BUDGET[key as keyof typeof INNER_DOCUMENT_BUDGET];

    test(`${path}: JS before load and the document stay within budget, with no stylesheet of its own`, async ({ page }, testInfo) => {
      const { document, scriptsBeforeLoad, stylesheetsBeforeLoad } = await transfersOf(page, path);
      const home = await transfersOf(page, "/");
      const homeSheets = new Set(home.stylesheetsBeforeLoad.map(({ path: sheet }) => sheet));
      const ownSheets = stylesheetsBeforeLoad.filter(({ path: sheet }) => !homeSheets.has(sheet));
      const scripts = total(scriptsBeforeLoad);
      testInfo.annotations.push(
        { type: "JS before load", description: `${kb(scripts)} gz in ${scriptsBeforeLoad.length} scripts: ${listed(scriptsBeforeLoad)}` },
        { type: "document", description: `${kb(document.encoded)} gz (${kb(document.decoded)} raw)` },
        { type: "stylesheets", description: listed(stylesheetsBeforeLoad) },
      );

      expect(scriptsBeforeLoad.length, "the page fetched no scripts before load").toBeGreaterThan(0);
      expectCompressed([...scriptsBeforeLoad, document]);
      const islandBudget = key === "gallery" ? GALLERY_ISLAND_BUDGET : key === "contact" && FORM_OPEN ? CONTACT_ISLAND_BUDGET : 0;
      const jsBudget = INNER_JS_BEFORE_LOAD_BUDGET + islandBudget;
      expect(scripts, `JS before load is ${kb(scripts)} gz`).toBeLessThanOrEqual(jsBudget);
      expect(document.encoded, `the document is ${kb(document.encoded)} gz`).toBeLessThanOrEqual(documentBudget);

      // Only the site-wide stylesheet. A route's own would be named in the prefetch of every page linking to
      // it, so those pages (home among them) would preload it, never apply it, and Chrome would warn.
      expect(ownSheets, "the page loads a stylesheet the home page does not").toEqual([]);
    });
  }
});

test.describe("the gallery's lightbox (375px, returning visit)", () => {
  test.skip(({ isMobile }) => !isMobile, "Measured once, on the phone project");
  test.skip(process.env.E2E_CONTENT === "published", "The gallery is a stub in production until photos are published");

  test("the island is all /gallery adds before load, within its own budget", async ({ page }, testInfo) => {
    const about = await aboutScripts(page);
    const { scriptsBeforeLoad } = await transfersOf(page, "/gallery");
    const island = scriptsBeforeLoad.filter(({ path }) => !about.has(path));
    // `next start` sends a file under COMPRESSION_THRESHOLD as it is, and the island is one: gzipBytes gzips it to compare.
    const bytes = (await gzipBytes(page, island)).reduce((sum, size) => sum + size, 0);
    testInfo.annotations.push({
      type: "gallery island",
      description: `${bytes} B gz (${total(island)} B as next start sends it) in ${island.length} scripts: ${listed(island)}`,
    });

    expect(island.length, "the gallery added one script of its own").toBe(1);
    expect(bytes, `the island is ${bytes} B gz`).toBeLessThanOrEqual(GALLERY_ISLAND_BUDGET);
  });

  test("the lightbox arrives after load, its stylesheet with it, within its own budget", async ({ page }, testInfo) => {
    const about = await aboutScripts(page);
    await page.goto("/gallery", { waitUntil: "load" });
    await expect(page.locator("dialog.lightbox"), "the lightbox's chunk landed").toBeAttached({ timeout: 15_000 });
    await page.waitForLoadState("networkidle");
    const afterLoad = await page.evaluate(() => {
      const [navigation] = performance.getEntriesByType("navigation") as PerformanceNavigationTiming[];
      return (performance.getEntriesByType("resource") as PerformanceResourceTiming[])
        .filter((entry) => /\.(js|css)$/.test(new URL(entry.name).pathname) && entry.startTime >= navigation.loadEventStart)
        .map((entry) => ({ path: new URL(entry.name).pathname, encoded: entry.encodedBodySize, decoded: entry.decodedBodySize, start: entry.startTime }));
    });
    const scripts = afterLoad.filter(({ path }) => path.endsWith(".js") && !about.has(path));
    const bodies = await Promise.all(scripts.map(async ({ path }) => (await page.request.get(path)).text()));
    const viewer = scripts.find((_, index) => bodies[index].includes("lightbox-count"));
    if (!viewer) throw new Error(`No script after load carries the lightbox: ${afterLoad.map(({ path }) => path).join(", ")}`);
    const chunk = afterLoad.filter(({ path, start }) => !about.has(path) && Math.abs(start - viewer.start) <= SAME_IMPORT_MS);
    const bytes = total(chunk);
    testInfo.annotations.push({
      type: "lightbox chunk",
      description: `${kb(bytes)} gz in ${chunk.length} files: ${chunk
        .map(({ path, encoded, decoded }) => `${path.split("/").pop()} ${kb(encoded)} (${kb(decoded)} raw)`)
        .join(", ")}`,
    });

    expect(chunk.some(({ path }) => path.endsWith(".css")), "its stylesheet comes with it, after load, not in the page's head").toBe(true);
    expect(bytes, `the lightbox is ${kb(bytes)} gz`).toBeLessThanOrEqual(LIGHTBOX_BUDGET);
  });
});

test.describe("the booking form's scripts (375px, returning visit)", () => {
  test.skip(({ isMobile }) => !isMobile, "Measured once, on the phone project");
  test.skip(!FORM_OPEN, "The form is closed in a production build without its settings");

  test("the form's island is the one script /contact adds before load, within its own budget", async ({ page }, testInfo) => {
    const about = await aboutScripts(page);
    const { scriptsBeforeLoad } = await transfersOf(page, "/contact");
    // Every page links to /contact, so /about's prefetch has fetched the island too: it is found by what it
    // holds (the error summary's id, BookDemoForm.tsx), and everything else must be a script /about has.
    const bodies = await Promise.all(scriptsBeforeLoad.map(async ({ path }) => (await page.request.get(path)).text()));
    const island = scriptsBeforeLoad.filter((_, index) => bodies[index].includes("demo-summary"));
    const others = scriptsBeforeLoad.filter((script) => !island.includes(script) && !about.has(script.path));
    const bytes = (await gzipBytes(page, island)).reduce((sum, size) => sum + size, 0);
    testInfo.annotations.push({ type: "contact island", description: `${bytes} B gz in ${island.length} scripts: ${listed(island)}` });

    expect(island.length, "the form's island is one script").toBe(1);
    expect(others, "scripts before load that are neither /about's nor the island").toEqual([]);
    expect(bytes, `the island is ${bytes} B gz`).toBeLessThanOrEqual(CONTACT_ISLAND_BUDGET);
  });

  test("its check and Turnstile come with the first focus in the form, never before, within their own budget", async ({ page }, testInfo) => {
    const about = await aboutScripts(page);
    const cloudflare = await stubTurnstile(page);
    await page.goto("/contact", { waitUntil: "networkidle" });
    await waitForReady(page);
    const settled = new Set((await scriptsSoFar(page)).map(({ path }) => path));
    expect(cloudflare.requests(), "Turnstile before the first focus").toEqual([]);

    await page.locator("#demo-name").focus();
    await waitForLive(page);
    const chunk = (await scriptsSoFar(page)).filter(({ path }) => !settled.has(path) && !about.has(path));
    const bodies = await Promise.all(chunk.map(async ({ path }) => (await page.request.get(path)).text()));
    const bytes = (await gzipBytes(page, chunk)).reduce((sum, size) => sum + size, 0);
    testInfo.annotations.push({ type: "form chunk", description: `${kb(bytes)} gz in ${chunk.length} scripts: ${listed(chunk)}` });

    expect(bodies.some((body) => body.includes("mmTurnstileReady")), "the focus brought the form's chunk").toBe(true);
    expect(bytes, `the form's chunk is ${kb(bytes)} gz`).toBeLessThanOrEqual(FORM_LIVE_BUDGET);
  });

  test("the thank-you's burst comes with the thank-you alone, within its own budget", async ({ page }, testInfo) => {
    const about = await aboutScripts(page);
    await stubTurnstile(page);
    await page.goto("/contact", { waitUntil: "networkidle" });
    await waitForReady(page);
    await page.locator("#demo-name").focus();
    await waitForLive(page);
    const beforeSent = new Set((await scriptsSoFar(page)).map(({ path }) => path));

    await fillForm(page, { name: "Latha Rao", phone: phoneFor(testInfo) });
    await submitButton(page).click();
    await expect(page.locator(".demo-thanks .journey-burst").first(), "the star burst").toBeAttached();
    const burst = (await scriptsSoFar(page)).filter(({ path }) => !beforeSent.has(path) && !about.has(path));
    const bytes = (await gzipBytes(page, burst)).reduce((sum, size) => sum + size, 0);
    testInfo.annotations.push({ type: "burst", description: `${bytes} B gz in ${burst.length} scripts: ${listed(burst)}` });

    expect(burst.length, "the thank-you brought the burst").toBeGreaterThan(0);
    expect(bytes, `the burst is ${bytes} B gz`).toBeLessThanOrEqual(BURST_BUDGET);
  });
});
