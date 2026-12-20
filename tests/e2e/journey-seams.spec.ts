import type { Page } from "@playwright/test";
import { JOURNEY_END_ID, JOURNEY_ID, STARS_ID } from "../../src/content/journey";
import { pictureOf, STARS_FRAMES } from "../../src/lib/journey/frames";
import { frameAt } from "../../src/lib/journey/sequence";
import { rgbDeltaE } from "./colour-difference";
import { expect, test } from "./fixtures";
import { waitForReady } from "./helpers";
import { boxOf, finaleScrub, navbarBottom, scrollGradually, scrollToTopOf } from "./journey-helpers";
import { cross, describeCrossing, shoot, type Crossing, type CrossingReport } from "./seam-helpers";

/**
 * The night sky has no seams (docs/PLAN.md, 5d as built). The Stars finale's square shows the page's
 * own sky right to its edges, playing and as its poster, and the Journey's sky meets JourneyEnd's
 * without a line or a step. Each meeting is sampled in the screenshot, a line of device pixels at a
 * time, from the sky beside it to the far side (seam-helpers.ts).
 */
const FINALE = `#${STARS_ID} .stars-finale`;
const SQUARE = `${FINALE} .stars-finale-frame`;
/** No line across a meeting may differ from the sky beside it by more than this ΔE00. */
const SEAM = 2;
/**
 * Less than one step of any channel at navy-950 (ΔE00 0.25 to 0.5): the square's own sky is the
 * page's to the step. One step over a square this size still shows as a faint box.
 */
const SAME = 0.2;
/** Just inside the outer 4% of the square, which only ever holds sky (stardust.ts, FINALE.edge): its own sky. */
const SKY_INSET = 0.055;
/** How far beside a meeting its sky is sampled from, in CSS pixels. */
const BESIDE = 12;
/** Clear of the navbar (and its shadow), and of the screen's foot. */
const CLEARANCE = 12;
/** The shortest stretch of an edge worth sampling, in CSS pixels. */
const SHORTEST = 40;

/** How far down the screen the sky shows unbroken: above the floating WhatsApp button, while it shows or fades out. */
async function skyFoot(page: Page): Promise<number> {
  // Read in one go: the button leaves the page as a CTA zone (JourneyEnd) comes onto the screen.
  const button = await page.evaluate(() => document.querySelector("[data-whatsapp-button]")?.getBoundingClientRect().top ?? null);
  return Math.min(page.viewportSize()!.height, button ?? Number.POSITIVE_INFINITY) - CLEARANCE;
}

/**
 * The square's edges, from the sky beside each to its own sky just inside, over the middle half of
 * each: the edges on the screen and clear of the navbar and the WhatsApp button.
 */
async function squareEdges(page: Page): Promise<Crossing[]> {
  const [clear, foot] = [(await navbarBottom(page)) + CLEARANCE, await skyFoot(page)];
  const width = page.viewportSize()!.width;
  const square = await boxOf(page, SQUARE);
  const side = square.right - square.left;
  const inset = side * SKY_INSET;
  const upright = [Math.max(square.top + side / 4, clear), Math.min(square.bottom - side / 4, foot)] as const;
  const level = [square.left + side / 4, square.right - side / 4] as const;
  const edges: Crossing[] = [
    { name: "left edge", lines: "columns", from: square.left - BESIDE, to: square.left + inset, along: upright },
    { name: "right edge", lines: "columns", from: square.right + BESIDE, to: square.right - inset, along: upright },
    { name: "top edge", lines: "rows", from: square.top - BESIDE, to: square.top + inset, along: level },
    { name: "bottom edge", lines: "rows", from: square.bottom + BESIDE, to: square.bottom - inset, along: level },
  ];
  return edges.filter(({ lines, from, to, along }) =>
    lines === "columns"
      ? Math.min(from, to) >= 0 && Math.max(from, to) <= width && along[1] - along[0] >= SHORTEST
      : Math.min(from, to) >= clear && Math.max(from, to) <= foot,
  );
}

/** No line across these meetings is unlike the sky beside each, and their far sides are that sky, to the step. */
function expectSeamless(reports: readonly CrossingReport[], where: string, unlikeFarSide: string): void {
  const summary = reports.map(describeCrossing).join("\n");
  // Kept in the report, passing or failing: the colours on each side of every meeting.
  test.info().annotations.push({ type: "seams", description: `${where}\n${summary}` });
  const seams = reports.filter(({ worst }) => worst.deltaE > SEAM).map(({ name }) => name);
  expect(seams, `${where}: a line across these is unlike the sky beside it\n${summary}`).toEqual([]);
  const unlike = reports.filter(({ far, reference }) => rgbDeltaE(far, reference) > SAME).map(({ name }) => name);
  expect(unlike, `${where}: ${unlikeFarSide}\n${summary}`).toEqual([]);
}

/** Every edge of the square on the screen shows the page's sky, with no line between. */
async function expectSeamlessSquare(page: Page, where: string): Promise<void> {
  // Measured first, then shot straight after, so the two agree.
  const edges = await squareEdges(page);
  const shot = await shoot(page);
  const reports = edges.map((edge) => cross(shot, edge));
  expect(reports.length, `${where}: an edge of the square on the screen`).toBeGreaterThan(0);
  expectSeamless(reports, where, "the square's sky inside these edges is not the page's");
}

/** Where the Journey's sky meets JourneyEnd, from JourneyEnd's navy up into the sky, across most of the width. */
async function journeyFoot(page: Page): Promise<CrossingReport> {
  const { top } = await boxOf(page, `#${JOURNEY_END_ID}`);
  const width = page.viewportSize()!.width;
  // Short of the progress rail and the floating WhatsApp button, on the right.
  const along = [Math.round(width * 0.04), Math.round(width * 0.86)] as const;
  return cross(await shoot(page), { name: "the Journey's foot", lines: "rows", from: top + BESIDE, to: top - BESIDE, along });
}

test.describe("the Stars finale's square", () => {
  test("playing, shows the page's own sky to its edges, from coming onto the screen to its last picture", async ({ page }) => {
    test.setTimeout(90_000);
    await page.goto("/");
    await waitForReady(page);
    await scrollToTopOf(page, STARS_ID);
    await expect(page.locator(`#${JOURNEY_ID}[data-live]`)).toBeAttached({ timeout: 10_000 });
    const { start, end } = await finaleScrub(page);
    const height = page.viewportSize()!.height;
    // Half way: the middle frame's own stretch of scroll, at its centre, clear of its neighbours'.
    const last = STARS_FRAMES.count - 1;
    const middle = start + ((end - start) * Math.round(last / 2)) / last;
    const stops = { "coming on": start - height / 5, start, middle, end };

    for (const [name, y] of Object.entries(stops)) {
      await scrollGradually(page, Math.round(y), 36);
      const progress = await page.evaluate(({ from, to }) => (window.scrollY - from) / (to - from), { from: start, to: end });
      const picture = String(pictureOf(frameAt(progress, STARS_FRAMES.count)));
      await expect(page.locator(`${FINALE} canvas`)).toHaveAttribute("data-picture", picture, { timeout: 15_000 });
      await expectSeamlessSquare(page, name);
    }
  });

  test("as the poster reduced motion shows, shows the page's own sky to its edges", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    await waitForReady(page);
    const centred = await page.evaluate((selector) => {
      const box = document.querySelector(selector)!.getBoundingClientRect();
      return Math.round(window.scrollY + box.top + box.height / 2 - window.innerHeight / 2);
    }, SQUARE);
    await scrollGradually(page, centred, 36);
    const poster = page.locator(`${FINALE} img`);
    await expect.poll(() => poster.evaluate((image: HTMLImageElement) => image.complete && image.naturalWidth > 0)).toBe(true);
    await expectSeamlessSquare(page, "the poster");
  });
});

for (const reducedMotion of ["no-preference", "reduce"] as const) {
  test(`the Journey's sky meets JourneyEnd's without a line (${reducedMotion} motion)`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion });
    await page.goto("/");
    await waitForReady(page);
    if (reducedMotion === "no-preference") {
      await scrollToTopOf(page, STARS_ID);
      await expect(page.locator(`#${JOURNEY_ID}[data-live]`)).toBeAttached({ timeout: 10_000 });
    }
    // JourneyEnd's top a little below the middle of the screen, at two scrolls a CSS pixel apart: on a
    // phone's 2.625 device pixels to the CSS pixel, the meeting falls at a different part of a pixel.
    const { top } = await boxOf(page, `#${JOURNEY_END_ID}`);
    const meeting = Math.round((await page.evaluate(() => window.scrollY)) + top - page.viewportSize()!.height * 0.55);
    for (const y of [meeting, meeting + 1]) {
      await scrollGradually(page, y, 36);
      expectSeamless([await journeyFoot(page)], `scrolled to ${y}`, "the sky above JourneyEnd is not its navy");
    }
  });
}
