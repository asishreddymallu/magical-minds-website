import { expect, test } from "./fixtures";
import { waitForFonts, waitForHydration, waitForReady } from "./helpers";
import { startTheMotion } from "./journey-helpers";

const WHEEL_DISTANCE = 800;
const NAVY_500 = "rgb(58, 70, 179)";
const GOLD = "rgb(255, 210, 63)";
const SCRIPT_CHUNKS = "**/_next/static/**/*.js";

/** The hero sub-line's words: the home page's reveal-pattern elements (word stagger, DESIGN.md §6). */
const WORD = "[data-subline-word]";
/** The words start this far down, in em (HeroSubline's start pose). */
const WORD_START_EM = 0.6;

async function wheelAndSample(page: import("@playwright/test").Page, sampleAfterMs: number) {
  await page.mouse.move(700, 450);
  await page.mouse.wheel(0, WHEEL_DISTANCE);
  await page.waitForTimeout(sampleAfterMs);
  return page.evaluate(() => window.scrollY);
}

interface WordPose {
  opacity: number;
  /** Vertical offset in px, from the computed transform. */
  y: number;
  /** The start offset in px: WORD_START_EM of the word's font size. */
  startY: number;
}

/** The pose of every sub-line word, as painted. */
const wordPoses = (page: import("@playwright/test").Page): Promise<WordPose[]> =>
  page.locator(WORD).evaluateAll(
    (words, startEm) =>
      words.map((word) => {
        const style = getComputedStyle(word);
        return {
          opacity: Number(style.opacity),
          y: new DOMMatrix(style.transform).m42,
          startY: startEm * parseFloat(style.fontSize),
        };
      }),
    WORD_START_EM,
  );

const isStartPose = (pose: WordPose) => pose.opacity === 0 && Math.abs(pose.y - pose.startY) < 0.01;
const isFinalPose = (pose: WordPose) => pose.opacity === 1 && pose.y === 0;

interface FrameSample {
  opacity: number;
  /** The first-visit loader still covers the page (it has not started to leave). */
  covered: boolean;
}

/**
 * Records the first word's opacity on every frame from the very first paint until it reaches 1, so a
 * test can see a snap that would be over before any assertion could look. Call before page.goto().
 */
async function recordFirstWordFrames(page: import("@playwright/test").Page): Promise<void> {
  await page.addInitScript((selector) => {
    const samples: FrameSample[] = [];
    (window as unknown as { __wordFrames: FrameSample[] }).__wordFrames = samples;
    const giveUpAt = performance.now() + 10_000;
    const sample = () => {
      const word = document.querySelector(selector);
      const root = document.documentElement;
      if (word) {
        samples.push({
          opacity: Number(getComputedStyle(word).opacity),
          covered: root.hasAttribute("data-first-visit") && !root.hasAttribute("data-loader"),
        });
      }
      if (samples.at(-1)?.opacity !== 1 && performance.now() < giveUpAt) requestAnimationFrame(sample);
    };
    requestAnimationFrame(sample);
  }, WORD);
}

const firstWordFrames = (page: import("@playwright/test").Page) =>
  page.evaluate(() => (window as unknown as { __wordFrames: FrameSample[] }).__wordFrames);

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
    // includeHidden: on phones the navbar's Login waits, hidden, in the menu sheet.
    await expect(page.getByRole("link", { name: "Login", includeHidden: true }).first()).toHaveAttribute(
      "href",
      portalUrl!,
    );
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
  /** More than the longest page-top-to-footer Tab order here; a safety stop, not a target. */
  const MAX_TABS = 80;
  const REGION_ORDER = ["skip link", "header", "main", "footer"];

  interface TabStop {
    name: string;
    region: string;
    ringColour: string;
    ringStyle: string;
    onDarkSurface: boolean;
  }

  const currentStop = (page: import("@playwright/test").Page): Promise<TabStop> =>
    page.evaluate(() => {
      const element = document.activeElement as HTMLElement;
      const style = getComputedStyle(element);
      const region = element.matches('a[href="#main"]')
        ? "skip link"
        : (["header", "main", "footer"].find((tag) => element.closest(tag)) ?? "elsewhere");
      return {
        name: (element.getAttribute("aria-label") ?? element.textContent ?? "").trim(),
        region,
        ringColour: style.outlineColor,
        ringStyle: style.outlineStyle,
        onDarkSurface: element.closest('[data-surface="dark"]') !== null,
      };
    });

  test("follow the real Tab order from the top, with the right colour the instant focus lands", async ({ page }) => {
    await page.goto("/");
    await waitForReady(page);

    // Real key presses from the very top of the page, until focus reaches the footer. Each stop is
    // sampled straight after it lands: a transitioned outline would still read the old colour.
    const stops: TabStop[] = [];
    while (stops.length < MAX_TABS && !stops.some((stop) => stop.region === "footer")) {
      await page.keyboard.press("Tab");
      stops.push(await currentStop(page));
    }

    expect(stops[0]).toMatchObject({ name: "Skip to content", region: "skip link" });
    expect(stops[1]).toMatchObject({ region: "header" });
    expect(stops[1].name).toMatch(/Magical Minds/);

    const regionRanks = stops.map((stop) => REGION_ORDER.indexOf(stop.region));
    expect(regionRanks, `regions: ${stops.map((stop) => stop.region).join(", ")}`).not.toContain(-1);
    expect(regionRanks).toEqual([...regionRanks].sort((a, b) => a - b));
    // Not vacuous: the walk went through the header, the page and the footer.
    expect(new Set(stops.map((stop) => stop.region))).toEqual(new Set(REGION_ORDER));
    expect(stops.some((stop) => stop.onDarkSurface)).toBe(true);

    for (const stop of stops) {
      expect(stop.ringStyle, stop.name).toBe("solid");
      expect(stop.ringColour, stop.name).toBe(stop.onDarkSurface ? GOLD : NAVY_500);
    }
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

test.describe("reveal pattern (start pose in CSS), on the hero sub-line", () => {
  test("paints the start pose before any JavaScript runs", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.route(SCRIPT_CHUNKS, (route) => route.abort());
    await page.goto("/");

    await expect(page.locator("html")).not.toHaveAttribute("data-hydrated", "true");
    const poses = await wordPoses(page);
    expect(poses.length).toBeGreaterThan(5);
    expect(poses.filter((pose) => !isStartPose(pose))).toEqual([]);
  });

  test("never paints the final pose before the stagger, so nothing snaps on hydration", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await recordFirstWordFrames(page);
    await page.goto("/");
    await waitForHydration(page);

    await expect.poll(async () => (await firstWordFrames(page)).at(-1)?.opacity).toBe(1);
    const opacities = (await firstWordFrames(page)).map((frame) => frame.opacity);
    expect(opacities[0]).toBe(0);
    // Only ever rises: a word that flashed in and back out would show as a drop here.
    expect(opacities).toEqual([...opacities].sort((a, b) => a - b));
  });

  test("GSAP brings every word from the start pose to the final pose", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.goto("/");
    await waitForHydration(page);

    await expect.poll(async () => (await wordPoses(page)).every(isFinalPose)).toBe(true);
  });

  test("reduced motion gets the final pose from the first paint, and keeps it", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.route(SCRIPT_CHUNKS, (route) => route.abort());
    await page.goto("/");
    expect((await wordPoses(page)).every(isFinalPose)).toBe(true);
    await page.unroute(SCRIPT_CHUNKS);

    await page.goto("/");
    await waitForHydration(page);
    expect((await wordPoses(page)).every(isFinalPose)).toBe(true);
  });
});

test.describe("reveal pattern under the first-visit loader", () => {
  test.use({ firstVisit: true });

  test("the words wait while the loader covers the page, then rise as it leaves", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await recordFirstWordFrames(page);
    await page.goto("/");

    await expect.poll(async () => (await firstWordFrames(page)).at(-1)?.opacity, { timeout: 8000 }).toBe(1);
    const frames = await firstWordFrames(page);
    const covered = frames.filter((frame) => frame.covered);
    // Not vacuous: the loader was seen covering the page.
    expect(covered.length).toBeGreaterThan(0);
    expect(covered.every((frame) => frame.opacity === 0)).toBe(true);
  });
});

test.describe("reveal pattern without JavaScript", () => {
  test.use({ javaScriptEnabled: false });

  test("visitors without scripts see the final pose", async ({ page }) => {
    await page.goto("/");
    expect((await wordPoses(page)).every(isFinalPose)).toBe(true);
  });
});

/** One level's gold line, as painted: its piece above the badge and its piece below. */
interface LinePiece {
  level: string;
  /** The level has a piece above its badge (not the first) and below it (not the last). */
  hasAbove: boolean;
  hasBelow: boolean;
  /** How far the piece above is slid up, in px (0: all of it shows; the badge's top: none of it). */
  hiddenAbove: number;
  /** The badge's top, in px from the level's top: the length of the piece above. */
  badgeTop: number;
  /** How much of the piece below is grown (0 to 1; its transform is a scale from the badge). */
  grownBelow: number;
  /** Where the piece below ends, in px from the level's top (the level clips it at its height), and that height. */
  drawnTo: number;
  height: number;
}

/** Every level's gold line (the first level has no piece above it, the last none below). */
const linePieces = (page: import("@playwright/test").Page): Promise<LinePiece[]> =>
  page.locator(".journey-level").evaluateAll((levels) =>
    levels.map((level) => {
      const badge = level.querySelector(".journey-badge")!;
      const matrix = (transform: string) => new DOMMatrix(transform === "none" ? "" : transform);
      const above = getComputedStyle(badge, "::before");
      const below = getComputedStyle(badge, "::after");
      const box = level.getBoundingClientRect();
      const [hasAbove, hasBelow] = [above.content !== "none", below.content !== "none"];
      const grownBelow = hasBelow ? matrix(below.transform).d : 1;
      return {
        level: level.id,
        hasAbove,
        hasBelow,
        hiddenAbove: hasAbove ? -matrix(above.transform).m42 : 0,
        badgeTop: badge.getBoundingClientRect().top - box.top,
        grownBelow,
        drawnTo: badge.getBoundingClientRect().bottom - box.top + grownBelow * Number.parseFloat(below.height),
        height: box.height,
      };
    }),
  );

const isUndrawn = (piece: LinePiece) =>
  (!piece.hasAbove || piece.hiddenAbove >= piece.badgeTop - 0.5) && (!piece.hasBelow || piece.grownBelow === 0);
const isWhole = (piece: LinePiece) => piece.hiddenAbove === 0 && piece.grownBelow === 1;

test.describe("scrubbed reveal (start pose in CSS), on the phone's gold line", () => {
  test.skip(({ isMobile }) => !isMobile, "Below 1024px; from there the line is whole until 5c");

  test("paints every level's line undrawn before any JavaScript runs", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.route(SCRIPT_CHUNKS, (route) => route.abort());
    await page.goto("/");

    await expect(page.locator("html")).not.toHaveAttribute("data-hydrated", "true");
    const pieces = await linePieces(page);
    expect(pieces).toHaveLength(8);
    expect(pieces.filter((piece) => !isUndrawn(piece))).toEqual([]);
  });

  test("the scroll draws a level's line down to its foot, and undraws it on the way back", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.goto("/");
    await waitForReady(page);
    await startTheMotion(page);
    const pieceOf = async (index: number) => (await linePieces(page))[index];
    const middle = 3;
    expect(isUndrawn(await pieceOf(middle)), "below the screen, it waits undrawn").toBe(true);

    // The level's foot above the reach line (60% down the screen), which draws its line all the way.
    const rest = await page.evaluate((index) => {
      const level = document.querySelectorAll(".journey-level")[index];
      return Math.round(window.scrollY + level.getBoundingClientRect().bottom - window.innerHeight * 0.5);
    }, middle);
    await page.evaluate((y) => window.scrollTo(0, y), rest);
    await expect.poll(async () => (await pieceOf(middle)).hiddenAbove).toBeLessThan(0.5);
    await expect.poll(async () => {
      const piece = await pieceOf(middle);
      return piece.drawnTo - piece.height;
    }).toBeGreaterThanOrEqual(0);

    await page.evaluate(() => window.scrollTo(0, 0));
    await expect.poll(async () => isUndrawn(await pieceOf(middle))).toBe(true);
  });

  test("reduced motion gets the whole line from the first paint, and keeps it", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.route(SCRIPT_CHUNKS, (route) => route.abort());
    await page.goto("/");
    expect((await linePieces(page)).every(isWhole)).toBe(true);
    await page.unroute(SCRIPT_CHUNKS);

    await page.goto("/");
    await waitForHydration(page);
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight / 2));
    await page.waitForTimeout(500);
    expect((await linePieces(page)).every(isWhole)).toBe(true);
  });
});

test.describe("scrubbed reveal without JavaScript", () => {
  test.use({ javaScriptEnabled: false });
  test.skip(({ isMobile }) => !isMobile, "Below 1024px");

  test("visitors without scripts see the whole line", async ({ page }) => {
    await page.goto("/");
    expect((await linePieces(page)).every(isWhole)).toBe(true);
  });
});
