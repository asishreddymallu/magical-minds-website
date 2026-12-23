import type { Page } from "@playwright/test";
import { JOURNEY, JOURNEY_END, JOURNEY_END_ID, JOURNEY_ID, STARS_ID } from "../../src/content/journey";
import { writeAnswer, writeQuestion } from "../../src/lib/abacus/sum";
import { contrastRatio } from "../unit/helpers/contrast";
import { abacusDrawingValue } from "./abacus-helpers";
import { expect, test } from "./fixtures";
import { pixelAt, waitForFonts, waitForReady } from "./helpers";
import { answerOnRods, boxOf, LEVELS, navbarBottom, rgbToHex, scrollToRest, scrollToTopOf, scrollToY } from "./journey-helpers";

/**
 * The static Journey (docs/PLAN.md, Phase 5a): every level complete in its final state, each on its
 * own sky, the gold line, the landings, and "Skip the journey". It is the whole Journey without
 * JavaScript and with reduced motion, so the checks run with each.
 */

const AA_BODY = 4.5;
/** The fade between two skies, at the top of each level (globals.css, --journey-band). */
const SKY_BAND_PX = 64;
const GOLD: [number, number, number] = [0xff, 0xd2, 0x3f];
/** Anti-aliasing and the browser's colour handling: how far a gold pixel may drift. */
const GOLD_TOLERANCE = 24;
/** The 44px minimum tap target (WCAG 2.5.8 enhanced, DESIGN.md). */
const TAP_TARGET_PX = 44;

/** Text at twice its size, as a phone's own text-size setting makes it (WCAG 1.4.4). */
const LARGE_TEXT = "200%";
/** The smallest phone screen the site is laid out for: there a level outgrows the screen. */
const SMALL_PHONE = { width: 320, height: 568 };
/** A star of the burst a badge gives when its level is reached (live/star-burst.ts): gold, and gone within a second. */
const BURST_STAR = ".journey-burst";
/** From this width, motion pins the sky and a scene panel beside the levels (Phase 5c, journey-desktop.spec.ts). */
const DESKTOP_WIDTH = 1024;

/**
 * The static layout, at every width: below 1024px it is what everyone gets; from there it is what
 * reduced motion (and no JavaScript, or a chunk that fails) gets, while motion pins one sky for all.
 */
async function useStaticLayout(page: Page): Promise<void> {
  if (page.viewportSize()!.width >= DESKTOP_WIDTH) await page.emulateMedia({ reducedMotion: "reduce" });
}

/** How many lines each level's name takes, in order: the heights its letters sit at. */
const nameLines = (page: Page) =>
  page.evaluate(() =>
    [...document.querySelectorAll(".journey-name [aria-hidden='true']")].map(
      (name) => new Set([...name.querySelectorAll("[data-letter]")].map((letter) => Math.round(letter.getBoundingClientRect().top))).size,
    ),
  );

/** Whatever in a level runs past the screen's right edge, where the level clips it, and by how much. */
const overhangs = (page: Page) =>
  page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>(".journey-level")].flatMap((level) => {
      const edge = level.getBoundingClientRect().right;
      const parts = level.querySelectorAll("p, .journey-name [aria-hidden='true'], .journey-sum span, .journey-abacus, .journey-scene, .journey-badge");
      return [...parts].flatMap((part) => {
        const over = Math.max(...[...part.getClientRects()].map((rect) => rect.right)) - edge;
        return over > 0.5 ? [`${level.id}: "${part.textContent?.trim().slice(0, 24)}" by ${Math.round(over)}px`] : [];
      });
    }),
  );

const isGold = ([r, g, b]: [number, number, number]) =>
  [r - GOLD[0], g - GOLD[1], b - GOLD[2]].every((difference) => Math.abs(difference) <= GOLD_TOLERANCE);

/**
 * Every level as a visitor reads it where it rests (its bottom on the screen's, where the live Journey
 * solves its sum): name, copy, the written sum with its answer showing, and the abacus at the answer.
 */
async function expectEveryLevelComplete(page: Page): Promise<void> {
  for (const level of LEVELS) {
    const item = page.locator(`li#${level.slug}`);
    await scrollToRest(page, level.slug);
    await expect(item.getByRole("heading", { level: 3, name: level.name })).toBeVisible();
    await expect(item.getByText(level.copy)).toBeVisible();
    await expect(item.locator(".journey-sum [aria-hidden='true']")).toHaveText(`${writeQuestion(level.sum)} = ${writeAnswer(level.sum)}`);
    await expect(item.locator("[data-answer]")).toBeVisible();
    // The answer's "?" veil (live Journey only) is gone.
    await expect.poll(() => item.locator("[data-answer]").evaluate((answer) => getComputedStyle(answer, "::after").content)).toBe("none");
    if (level.abacus !== "none") {
      const drawing = item.locator(".journey-abacus svg");
      await expect.poll(() => abacusDrawingValue(drawing), { message: `${level.name}'s abacus` }).toBe(answerOnRods(level));
    }
  }
}

/** Skip the journey from its link, by keyboard: focus lands on JourneyEnd, then the demo button. */
async function expectSkipToEnd(page: Page): Promise<void> {
  const skip = page.locator(`#${JOURNEY_ID}`).getByRole("link", { name: JOURNEY.skipLink });
  await skip.scrollIntoViewIfNeeded();
  await expect(skip).toBeVisible();
  expect((await skip.boundingBox())!.height).toBeGreaterThanOrEqual(TAP_TARGET_PX);

  await skip.focus();
  await page.keyboard.press("Enter");
  const end = page.locator(`#${JOURNEY_END_ID}`);
  await expect(end).toBeFocused();
  await expect(page).toHaveURL(new RegExp(`#${JOURNEY_END_ID}$`));
  const heading = end.getByRole("heading", { level: 2, name: JOURNEY_END.heading });
  await expect(heading).toBeInViewport();
  await expect.poll(async () => (await heading.boundingBox())!.y).toBeGreaterThanOrEqual(await navbarBottom(page));

  await page.keyboard.press("Tab");
  await expect(end.getByRole("link", { name: JOURNEY_END.primaryCta.label })).toBeFocused();
}

test.describe("the static Journey", () => {
  test("shows every level complete, each abacus at its answer", async ({ page }) => {
    await page.goto("/");
    await waitForReady(page);
    await expectEveryLevelComplete(page);
  });

  test("is one screen per level, and nothing in it is pinned", async ({ page }) => {
    await useStaticLayout(page);
    await page.goto("/");
    await waitForReady(page);
    const { heights, screen, pinned } = await page.evaluate((id) => {
      const journey = document.getElementById(id)!;
      return {
        heights: [...journey.querySelectorAll(".journey-level")].map((item) => item.getBoundingClientRect().height),
        screen: window.innerHeight,
        pinned: [...journey.querySelectorAll("*")].filter((element) => ["sticky", "fixed"].includes(getComputedStyle(element).position)).length,
      };
    }, JOURNEY_ID);
    expect(heights).toHaveLength(LEVELS.length);
    for (const height of heights) expect(height).toBeGreaterThanOrEqual(screen - 1);
    expect(pinned).toBe(0);
  });

  test("paints each level's own sky, and every line of its text passes AA on it", async ({ page }) => {
    await useStaticLayout(page);
    await page.goto("/");
    await waitForReady(page);
    for (const level of LEVELS) {
      const { sky, token, texts } = await page.evaluate((slug) => {
        const item = document.getElementById(slug)!;
        const colour = (element: Element) => getComputedStyle(element).color;
        return {
          sky: getComputedStyle(item).backgroundColor,
          token: getComputedStyle(document.documentElement).getPropertyValue(`--color-${item.dataset.sky}`).trim(),
          texts: [".journey-eyebrow", ".journey-name [aria-hidden='true']", ".journey-scene-line", ".journey-text", ".journey-sum"].map(
            (selector) => [selector, colour(item.querySelector(selector)!)] as const,
          ),
        };
      }, level.slug);
      expect(rgbToHex(sky), `${level.name}'s sky`).toBe(token);
      for (const [selector, text] of texts) {
        expect(contrastRatio(rgbToHex(text), token), `${level.name}: ${selector}`).toBeGreaterThanOrEqual(AA_BODY);
      }
    }
  });

  test("keeps every word out of the band where two skies meet", async ({ page }) => {
    await useStaticLayout(page);
    await page.goto("/");
    await waitForReady(page);
    const gaps = await page.evaluate(() =>
      [...document.querySelectorAll<HTMLElement>(".journey-level")].map((item) => {
        const top = item.getBoundingClientRect().top;
        const firstWords = Math.min(
          ...[".journey-copy", ".journey-work"].map((selector) => item.querySelector(selector)!.getBoundingClientRect().top),
        );
        return [item.id, firstWords - top] as const;
      }),
    );
    for (const [id, gap] of gaps) expect(gap, id).toBeGreaterThanOrEqual(SKY_BAND_PX);
  });

  test("draws the gold line unbroken from the first badge to the last, through the night beat", async ({ page }) => {
    await page.goto("/");
    await waitForReady(page);
    const badge = await boxOf(page, ".journey-badge");
    const x = Math.round((badge.left + badge.right) / 2);
    // Each level in order, with the night beat where it shows (from 1024px with motion): name, and top in the page.
    const items = await page.evaluate(() =>
      [...document.querySelectorAll<HTMLElement>(".journey-levels > li")]
        .filter((item) => getComputedStyle(item).display !== "none")
        .map((item) => ({ name: item.id || "the night beat", top: window.scrollY + item.getBoundingClientRect().top })),
    );
    expect(items.length, "every level, and the night beat at most once").toBeGreaterThanOrEqual(LEVELS.length);

    for (const [index, item] of items.entries()) {
      // The boundary between this item and the one before it, mid-screen.
      await scrollToY(page, Math.round(item.top - page.viewportSize()!.height / 2));
      await expect(page.locator(BURST_STAR), "a reached badge's stars, still flying").toHaveCount(0);
      const boundary = Math.round(item.top - (await page.evaluate(() => window.scrollY)));
      const [above, below] = [await pixelAt(page, x, boundary - 3), await pixelAt(page, x, boundary + 3)];
      if (index === 0) {
        // The line starts at the first badge, not above it.
        expect(isGold(below), "above the first badge").toBe(false);
      } else {
        expect(isGold(above), `${items[index - 1].name} → ${item.name}, above`).toBe(true);
        expect(isGold(below), `${items[index - 1].name} → ${item.name}, below`).toBe(true);
      }
    }

    // …and ends at the last badge.
    await scrollToTopOf(page, STARS_ID);
    await expect(page.locator(BURST_STAR)).toHaveCount(0);
    const lastBadge = await boxOf(page, `#${STARS_ID} .journey-badge`);
    expect(isGold(await pixelAt(page, x, Math.round(lastBadge.top) - 6)), "above the last badge").toBe(true);
    expect(isGold(await pixelAt(page, x, Math.round(lastBadge.bottom) + 6)), "below the last badge").toBe(false);
  });
});

test.describe("the static Journey under reduced motion", () => {
  test.beforeEach(async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
  });

  test("shows every level complete, each abacus at its answer", async ({ page }) => {
    await page.goto("/");
    await waitForReady(page);
    await expectEveryLevelComplete(page);
  });

  test("skips to its end: focus lands there, then on Book a free demo", async ({ page }) => {
    await page.goto("/");
    await waitForReady(page);
    await expectSkipToEnd(page);
  });
});

test.describe("the static Journey with JavaScript turned off", () => {
  test.use({ javaScriptEnabled: false });

  test("shows every level complete, each abacus at its answer", async ({ page }) => {
    await page.goto("/");
    await waitForFonts(page);
    await expectEveryLevelComplete(page);
  });

  test("skips to its end: focus lands there, then on Book a free demo", async ({ page }) => {
    await page.goto("/");
    await waitForFonts(page);
    await expectSkipToEnd(page);
  });

  test("lands /#stars with the level's sky filling the screen", async ({ page }) => {
    await page.goto(`/#${STARS_ID}`);
    await waitForFonts(page);
    await expect.poll(async () => Math.abs((await boxOf(page, `#${STARS_ID}`)).top)).toBeLessThan(1);
  });
});

test.describe("the static Journey on phones, with large text or a small screen", () => {
  test.skip(({ isMobile }) => !isMobile, "The phone layout: from 1024px the stars sit beside the text");

  for (const motion of ["no-preference", "reduce"] as const) {
    test(`keeps every word on screen at 200% text, breaking a name only where it cannot fit (${motion} motion)`, async ({ page }) => {
      await page.emulateMedia({ reducedMotion: motion });
      await page.goto("/");
      await waitForReady(page);
      expect(await nameLines(page)).toEqual(LEVELS.map(() => 1));
      const nameSize = () => page.evaluate(() => parseFloat(getComputedStyle(document.querySelector(".journey-name")!).fontSize));
      const normalSize = await nameSize();
      await page.evaluate((size) => {
        document.documentElement.style.fontSize = size;
      }, LARGE_TEXT);
      // The emulated phone applies the new size a frame or two later.
      await expect.poll(nameSize).toBe(normalSize * 2);
      expect(await overhangs(page)).toEqual([]);
    });
  }

  test("keeps the stars above the words on every night level of a 320×568 screen", async ({ page }) => {
    await page.setViewportSize(SMALL_PHONE);
    await page.goto("/");
    await waitForReady(page);
    const levels = await page.evaluate(() =>
      [...document.querySelectorAll<HTMLElement>(".journey-level[data-tone='dark']")].map((level) => {
        const box = level.getBoundingClientRect();
        return {
          id: level.id,
          height: box.height,
          words: level.querySelector(".journey-eyebrow")!.getBoundingClientRect().top - box.top,
          mask: getComputedStyle(level, "::before").maskImage,
        };
      }),
    );
    expect(levels.some(({ height }) => height > SMALL_PHONE.height), "a night level taller than the screen").toBe(true);
    for (const { id, height, words, mask } of levels) {
      const clear = /rgba\(0, 0, 0, 0\) ([\d.]+)(px|%|svh)/.exec(mask);
      expect(clear, `${id}'s stars fade out: ${mask}`).not.toBeNull();
      const [, value, unit] = clear!;
      const end = Number(value) * (unit === "px" ? 1 : unit === "%" ? height / 100 : SMALL_PHONE.height / 100);
      expect(end, `${id}: where the stars end, against its first words`).toBeLessThanOrEqual(words);
    }
  });
});

test.describe("Skip the journey", () => {
  test("is the Journey's first Tab stop", async ({ page }) => {
    await page.goto("/");
    await waitForReady(page);
    await page.getByRole("link", { name: "See the journey" }).focus();
    // The next stop inside the Journey, whatever the hero still has after its secondary button.
    let inJourney = false;
    for (let presses = 0; presses < 20 && !inJourney; presses += 1) {
      await page.keyboard.press("Tab");
      inJourney = await page.evaluate((id) => document.activeElement?.closest(`#${id}`) !== null, JOURNEY_ID);
    }
    await expect(page.locator(`#${JOURNEY_ID}`).getByRole("link", { name: JOURNEY.skipLink })).toBeFocused();
  });

  test("jumps to the end of the Journey: focus lands there, then on Book a free demo", async ({ page }) => {
    await page.goto("/");
    await waitForReady(page);
    await expectSkipToEnd(page);
  });
});

test.describe("landing on a link to the Journey", () => {
  const LANDINGS = [
    { id: JOURNEY_ID, heading: { level: 2, name: JOURNEY.heading }, fillsScreen: false },
    ...LEVELS.map((level) => ({ id: level.slug, heading: { level: 3, name: level.name }, fillsScreen: true })),
    { id: JOURNEY_END_ID, heading: { level: 2, name: JOURNEY_END.heading }, fillsScreen: false },
  ] as const;

  for (const landing of LANDINGS) {
    test(`/#${landing.id} lands with its heading below the navbar`, async ({ page }) => {
      await page.goto(`/#${landing.id}`);
      await waitForReady(page);
      const heading = page.locator(`#${landing.id}`).getByRole("heading", landing.heading).first();
      await expect(heading).toBeInViewport();
      await expect.poll(async () => (await heading.boundingBox())!.y).toBeGreaterThanOrEqual(await navbarBottom(page));
      if (landing.fillsScreen) {
        // A level's link shows its own sky from the top of the screen, not the level above's.
        await expect.poll(async () => Math.abs((await boxOf(page, `#${landing.id}`)).top)).toBeLessThan(1);
      }
    });
  }
});

test.describe("the static Journey on a 320px phone at 200% text", () => {
  test.skip(({ isMobile }) => !isMobile, "The phone layout");

  test("keeps every word on screen, the Achievers' 10.25 included", async ({ page }) => {
    await page.setViewportSize(SMALL_PHONE);
    await page.goto("/");
    await waitForReady(page);
    const nameSize = () => page.evaluate(() => parseFloat(getComputedStyle(document.querySelector(".journey-name")!).fontSize));
    const normalSize = await nameSize();
    await page.evaluate((size) => {
      document.documentElement.style.fontSize = size;
    }, LARGE_TEXT);
    await expect.poll(nameSize).toBe(normalSize * 2);
    expect(await overhangs(page)).toEqual([]);
  });
});

test.describe("the floating actions beside a resting level", () => {
  test.skip(({ isMobile }) => !isMobile, "Phones and tablets (below 1024px), where a level keeps clear of them");

  const SCREENS = [
    { width: 320, height: 568 },
    { width: 375, height: 812 },
    { width: 412, height: 915 },
    { width: 768, height: 1024 },
  ];

  /** The parts of a level the actions cover (below 768px the demo pill too): its abacus, its written sum or its answer. */
  const covered = (page: Page, id: string) =>
    page.evaluate((target) => {
      const actions = document.querySelector("[data-floating-actions]");
      if (!actions) return null;
      const box = actions.getBoundingClientRect();
      const level = document.getElementById(target)!;
      const parts = [level.querySelector(".journey-abacus"), level.querySelector(".journey-sum > [aria-hidden='true']"), level.querySelector("[data-answer]")];
      return parts.flatMap((part) =>
        part && [...part.getClientRects()].some((rect) => rect.left < box.right && box.left < rect.right && rect.top < box.bottom && box.top < rect.bottom)
          ? [part.className || part.tagName]
          : [],
      );
    }, id);

  for (const screen of SCREENS) {
    test(`covers no abacus and no sum at ${screen.width}×${screen.height}`, async ({ page }) => {
      await page.setViewportSize(screen);
      await page.goto("/");
      await waitForReady(page);
      let shown = 0;
      for (const level of LEVELS) {
        await scrollToRest(page, level.slug);
        // The actions keep out of CTA zones, which may touch the first and last levels' edges.
        await page.waitForTimeout(150);
        if ((await covered(page, level.slug)) === null) continue;
        shown += 1;
        await expect.poll(() => covered(page, level.slug), { message: level.name }).toEqual([]);
      }
      expect(shown, "levels resting with the actions on screen").toBeGreaterThanOrEqual(LEVELS.length - 2);
    });
  }
});

test.describe("the footer's demo strip", () => {
  const FOOTER_CTA = "footer [data-footer-cta]";

  test("is left out on the home page, which ends with JourneyEnd's own demo call", async ({ page }) => {
    await page.goto("/");
    await waitForReady(page);
    await expect(page.locator(`#${JOURNEY_END_ID}`).getByRole("link", { name: JOURNEY_END.primaryCta.label })).toBeAttached();
    await expect(page.locator(FOOTER_CTA)).toBeAttached();
    await expect(page.locator(FOOTER_CTA)).toBeHidden();
  });

  test("is left out on /contact, where the booking slot is the demo call", async ({ page }) => {
    await page.goto("/contact");
    await waitForReady(page);
    await expect(page.locator("#book-demo")).toBeVisible();
    await expect(page.locator(FOOTER_CTA)).toBeAttached();
    await expect(page.locator(FOOTER_CTA)).toBeHidden();
  });

  for (const path of ["/about", "/programs", "/competitions", "/gallery", "/faq"]) {
    test(`stays on ${path}`, async ({ page }) => {
      await page.goto(path);
      await waitForReady(page);
      await expect(page.locator(FOOTER_CTA)).toBeVisible();
      await expect(page.locator(FOOTER_CTA).getByRole("heading", { name: "Ready to see the magic?" })).toBeVisible();
    });
  }
});
