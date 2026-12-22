import type { Page } from "@playwright/test";
import { TESTIMONIAL_CONTROLS as COPY } from "../../src/content/testimonial-controls";
import { TESTIMONIALS } from "../../src/content/testimonials";
import { AUTO_ADVANCE_MS } from "../../src/lib/home/carousel";
import { seriousAxeFindings } from "./axe";
import { expect, test } from "./fixtures";
import { CLS_LIMIT, layoutShifts, waitForReady } from "./helpers";

/**
 * The testimonial carousel (docs/PLAN.md Phase 6, 6c; D20, D22): at rest the first card lines up
 * with the heading, and Next brings each card to that same edge; Pause, Previous and Next arrive in
 * the space kept for them, Pause first in the tab order; it moves on every 7 s only while wholly on
 * screen, says nothing when it does, and stops for good once the visitor uses it; under reduced
 * motion there is no Pause and it never moves on its own. The rules in detail: carousel.test.tsx.
 */
test.skip(process.env.E2E_CONTENT === "published", "The testimonials show only in the placeholder build (npm run build:e2e)");

const CHUNK_TIMEOUT = 15_000;
/** A card's rest and the heading's edge agree to the pixel (a phone's card is 82vw, so half a pixel). */
const EDGE_PX = 1;
/** Long enough for a 7 s auto-advance that was going to come to have come. */
const NO_ADVANCE_MS = AUTO_ADVANCE_MS + 1000;
const COUNT = TESTIMONIALS.items.length;

const section = (page: Page) => page.locator("#testimonials");
const scroller = (page: Page) => page.getByRole("group", { name: "Parent testimonials" });
const control = (page: Page, name: string) => section(page).getByRole("button", { name, exact: true });
const spoken = (page: Page) => section(page).locator(".testimonial-controls [aria-live='polite']");
const scrollLeft = (page: Page) => scroller(page).evaluate((element) => element.scrollLeft);

/** How far the card at `index` sits from the heading's left edge. */
const offsetFromHeading = (page: Page, index: number) =>
  section(page).evaluate((element, at) => {
    const heading = element.querySelector("h2")!.getBoundingClientRect();
    return element.querySelectorAll(".testimonial")[at].getBoundingClientRect().left - heading.left;
  }, index);

/** Where the card at `index` rests: the row's scroll position that puts it at the heading's edge. */
const restOf = (page: Page, index: number) =>
  scroller(page).evaluate((element, at) => {
    const cards = element.querySelectorAll<HTMLElement>(".testimonial");
    return cards[at].offsetLeft - cards[0].offsetLeft;
  }, index);

/** Scrolls until the row's top sits at `fraction` of the screen's height, and holds there. */
async function placeRow(page: Page, fraction: number): Promise<void> {
  await expect
    .poll(() =>
      scroller(page).evaluate((element, at) => {
        const offset = element.getBoundingClientRect().top - at * window.innerHeight;
        if (Math.abs(offset) < 2) return true;
        window.scrollTo(0, window.scrollY + offset);
        return false;
      }, fraction),
    )
    .toBe(true);
}

/** The row wholly on screen: its top a fifth of the way down, below the navbar. */
const WHOLLY_ON_SCREEN = 0.2;
/** Its top 70% of the way down: the rest of it off the bottom of the screen. */
const PARTLY_ON_SCREEN = 0.7;

/** The home page with the controls in, and the row wholly on screen. */
async function openCarousel(page: Page): Promise<void> {
  await page.goto("/");
  await waitForReady(page);
  await expect(control(page, COPY.next), "the controls arrived").toBeAttached({ timeout: CHUNK_TIMEOUT });
  await placeRow(page, WHOLLY_ON_SCREEN);
  const box = await scroller(page).evaluate((element) => {
    const { top, bottom } = element.getBoundingClientRect();
    return { top, bottom, height: window.innerHeight };
  });
  expect(box.bottom, "the whole row fits on the screen").toBeLessThanOrEqual(box.height);
}

test("rests with the first card at the heading's edge, and Next brings each card there", async ({ page }) => {
  await openCarousel(page);
  expect(Math.abs(await offsetFromHeading(page, 0)), "the first card lines up with the heading").toBeLessThanOrEqual(EDGE_PX);

  await control(page, COPY.next).click();
  await expect.poll(() => offsetFromHeading(page, 1).then(Math.abs), { message: "the second card at the heading's edge" }).toBeLessThanOrEqual(EDGE_PX);
  await control(page, COPY.next).click();
  await expect.poll(() => offsetFromHeading(page, 2).then(Math.abs), { message: "the third card at the heading's edge" }).toBeLessThanOrEqual(EDGE_PX);
});

test("puts Pause first in the tab order, then Previous, Next and the row", async ({ page }) => {
  await openCarousel(page);
  // Start where a keyboard visitor comes from: the last thing to tab to before the section (focus
  // inside the section would count as using the carousel, and turn Pause into Play).
  await section(page).evaluate((element) => {
    const all = [...document.querySelectorAll<HTMLElement>("a[href], button, input, [tabindex='0']")];
    const before = all.filter((candidate) => element.compareDocumentPosition(candidate) & Node.DOCUMENT_POSITION_PRECEDING && candidate.offsetParent !== null);
    before.at(-1)!.focus();
  });
  for (const name of [COPY.pause, COPY.previous, COPY.next]) {
    await page.keyboard.press("Tab");
    await expect(control(page, name)).toBeFocused();
  }
  await page.keyboard.press("Tab");
  await expect(scroller(page)).toBeFocused();
});

test("moves on every 7 s only while wholly on screen, quietly, and stops for good once Next is used", async ({ page }) => {
  test.setTimeout(60_000);
  await openCarousel(page);
  const start = Date.now();
  await expect.poll(() => scrollLeft(page), { message: "it moved on by itself", timeout: AUTO_ADVANCE_MS + 3000 }).toBe(await restOf(page, 1));
  expect(Date.now() - start, "after about 7 s").toBeGreaterThan(AUTO_ADVANCE_MS - 1500);
  await expect(spoken(page), "moving on by itself, it says nothing").toHaveText("");

  // Part of it off the bottom of the screen: it waits.
  await placeRow(page, PARTLY_ON_SCREEN);
  expect(await scroller(page).evaluate((element) => element.getBoundingClientRect().bottom > window.innerHeight), "the row runs off the screen").toBe(true);
  const before = await scrollLeft(page);
  await page.waitForTimeout(NO_ADVANCE_MS);
  expect(await scrollLeft(page), "it waited while part of it was off screen").toBe(before);

  await placeRow(page, WHOLLY_ON_SCREEN);
  await control(page, COPY.next).click();
  await expect(spoken(page)).toHaveText(COPY.position(3, COUNT));
  await expect(control(page, COPY.play), "Pause became Play: it has stopped").toBeVisible();
  await expect.poll(() => scrollLeft(page)).toBe(await restOf(page, 2));
  await page.waitForTimeout(NO_ADVANCE_MS);
  expect(await scrollLeft(page), "it never moves on by itself again").toBe(await restOf(page, 2));
});

test("says where it is after Previous, round the start", async ({ page }) => {
  await openCarousel(page);
  await control(page, COPY.previous).click();
  await expect(spoken(page)).toHaveText(COPY.position(COUNT, COUNT));
  await expect.poll(() => scrollLeft(page)).toBe(await restOf(page, COUNT - 1));
});

test("stops for good when the visitor presses on a card, and Play starts it again", async ({ page }) => {
  await openCarousel(page);
  await section(page).locator(".testimonial blockquote").first().click();
  await expect(control(page, COPY.play)).toBeVisible();
  await control(page, COPY.play).click();
  await expect(control(page, COPY.pause)).toBeVisible();
});

test("keeps its controls in the space kept for them: nothing moves when they arrive", async ({ page }) => {
  await page.goto("/#testimonials");
  await waitForReady(page);
  await expect(control(page, COPY.next)).toBeAttached({ timeout: CHUNK_TIMEOUT });
  const { total, shifts } = await layoutShifts(page);
  expect(total, shifts.join("\n")).toBeLessThan(CLS_LIMIT);
});

test("keeps its controls in one row inside the heading's column at twice the text size", async ({ page }, testInfo) => {
  await page.goto("/");
  await waitForReady(page);
  await expect(control(page, COPY.next), "the controls arrived").toBeAttached({ timeout: CHUNK_TIMEOUT });
  await page.addStyleTag({ content: "html { font-size: 200%; }" });
  // On phones, the narrowest screens too.
  const height = page.viewportSize()!.height;
  const widths = testInfo.project.name === "phone-375" ? [320, 375] : [page.viewportSize()!.width];
  for (const width of widths) {
    await page.setViewportSize({ width, height });
    const { buttons, contentRight } = await section(page).evaluate((element) => {
      const head = element.querySelector<HTMLElement>(".testimonials-head")!;
      return {
        buttons: [...head.querySelectorAll(".testimonial-controls button")].map((button) => {
          const { top, right } = button.getBoundingClientRect();
          return { top, right };
        }),
        contentRight: head.getBoundingClientRect().right - Number.parseFloat(getComputedStyle(head).paddingRight),
      };
    });
    expect(buttons, `${width}px: Pause, Previous and Next`).toHaveLength(3);
    for (const button of buttons) {
      expect(button.top, `${width}px: one row`).toBe(buttons[0].top);
      expect(button.right, `${width}px: inside the heading's column`).toBeLessThanOrEqual(contentRight + 0.5);
    }
    expect(contentRight, `${width}px: which ends on screen`).toBeLessThanOrEqual(width + 0.5);
  }
});

test("has no serious axe issue with its controls in", async ({ page }) => {
  await openCarousel(page);
  expect(await seriousAxeFindings(page, ["#testimonials"])).toEqual([]);
});

test.describe("with reduced motion", () => {
  test.use({ reducedMotion: "reduce" });

  test("has no Pause and never moves on its own; Previous and Next jump", async ({ page }) => {
    test.setTimeout(45_000);
    await openCarousel(page);
    await expect(section(page).locator(".testimonial-controls button")).toHaveCount(2);
    await expect(control(page, COPY.pause)).toHaveCount(0);
    await page.waitForTimeout(NO_ADVANCE_MS);
    expect(await scrollLeft(page), "it stays put").toBe(0);

    await control(page, COPY.next).click();
    await expect(spoken(page)).toHaveText(COPY.position(2, COUNT));
    expect(await scrollLeft(page), "at once, with no smooth scroll").toBe(await restOf(page, 1));
  });
});

test.describe("with forced colours (Windows high contrast)", () => {
  test.use({ forcedColors: "active" });

  test("draws its controls' edges and icons in system colours", async ({ page }) => {
    await openCarousel(page);
    const looks = await section(page)
      .locator(".testimonial-controls button")
      .evaluateAll((buttons) =>
        buttons.map((button) => {
          const style = getComputedStyle(button);
          return { edge: style.borderTopStyle, edgeColor: style.borderTopColor, icon: getComputedStyle(button.querySelector("path")!).stroke };
        }),
      );
    expect(looks).toHaveLength(3);
    for (const look of looks) {
      expect(look.edge).toBe("solid");
      expect(look.edgeColor).not.toBe("rgba(0, 0, 0, 0)");
      expect(look.icon).not.toBe("none");
    }
  });
});
