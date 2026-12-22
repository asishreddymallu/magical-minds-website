import type { Page } from "@playwright/test";
import { STATS } from "../../src/content/stats";
import { GALLERY } from "../../src/content/gallery";
import { GALLERY_SECTION, TESTIMONIALS_SECTION, WHY_ABACUS } from "../../src/content/home";
import { JOURNEY_END_ID } from "../../src/content/journey";
import { formatMonth } from "../../src/lib/content/format-month";
import { seriousAxeFindings } from "./axe";
import { expect, test } from "./fixtures";
import { CLS_LIMIT, layoutShifts, waitForFonts, waitForReady } from "./helpers";
import { scrollGradually, scrollToTopOf, scrollToY } from "./journey-helpers";

/**
 * The home page's other sections (docs/PLAN.md, Phase 6a): Why abacus, Stats, the gallery strip,
 * Testimonials and JourneyEnd's beads, all CSS and server-rendered. The suite runs against a build
 * with PLACEHOLDER_CONTENT=show (npm run build:e2e), where the sections still waiting for the
 * academy's real content show their stand-ins under a PLACEHOLDER badge. Against a production build
 * (E2E_CONTENT=published) only the published sections are there, and only that is checked.
 */

const PUBLISHED_ONLY = process.env.E2E_CONTENT === "published";
const IN_ORDER = ["hero", "why-abacus", "stats", "gallery-strip", "testimonials", "journey", JOURNEY_END_ID];
/** Each is waiting for real content from the academy (src/content). */
const PLACEHOLDER_SECTIONS = ["stats", "gallery-strip", "testimonials"];
/** What is published: the Journey is final, and Why abacus is real arithmetic. */
const PUBLISHED_SECTIONS = ["hero", "why-abacus", "journey", JOURNEY_END_ID];
const NEW_SECTIONS = ["#why-abacus", "#stats", "#gallery-strip", "#testimonials"];
const GALLERY_FILES = "/images/gallery/";
/** The marquee moves about 40px a second: this far in a second means it is moving. */
const MOVING_PX = 10;

const sectionTops = (page: Page, ids: readonly string[]) =>
  page.evaluate(
    (list) => list.map((id) => (document.getElementById(id) ? Math.round(document.getElementById(id)!.getBoundingClientRect().top + window.scrollY) : null)),
    ids,
  );

const animationOf = (page: Page, selector: string) =>
  page.locator(selector).first().evaluate((element) => {
    const style = getComputedStyle(element);
    return { name: style.animationName, state: style.animationPlayState };
  });

/** The marquee track's left edge: it slides left as it plays. */
const trackLeft = (page: Page) => page.locator(".strip-track").evaluate((track) => track.getBoundingClientRect().left);

test.describe("which sections the page shows", () => {
  test.skip(!PUBLISHED_ONLY, "Against a production build only (E2E_CONTENT=published)");

  test("is the published ones alone: no stand-in, no badge, no gallery photo", async ({ page }) => {
    const requested: string[] = [];
    page.on("request", (request) => {
      if (request.url().includes(GALLERY_FILES)) requested.push(request.url());
    });
    await page.goto("/");
    await waitForReady(page);
    const tops = await sectionTops(page, IN_ORDER);
    expect(IN_ORDER.filter((id, index) => tops[index] !== null)).toEqual(PUBLISHED_SECTIONS);
    await expect(page.locator("[data-placeholder-badge]")).toHaveCount(0);
    expect(await page.locator("body").innerText()).not.toMatch(/PLACEHOLDER/);
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await page.waitForTimeout(500);
    expect(requested).toEqual([]);
  });
});

test.describe("the sections, with their stand-ins showing", () => {
  test.skip(PUBLISHED_ONLY, "Against the placeholder build only (npm run build:e2e)");

  test("come in order: the daylight sections, then the Journey and its end", async ({ page }) => {
    await page.goto("/");
    await waitForReady(page);
    const tops = await sectionTops(page, IN_ORDER);
    expect(tops.every((top) => top !== null), `every section is on the page: ${tops.join(", ")}`).toBe(true);
    expect([...tops].sort((a, b) => a! - b!)).toEqual(tops);
  });

  test("mark every stand-in with a PLACEHOLDER badge, and the real arithmetic with none", async ({ page }) => {
    await page.goto("/");
    await waitForReady(page);
    await expect(page.locator("[data-placeholder-badge]")).toHaveCount(PLACEHOLDER_SECTIONS.length);
    for (const id of PLACEHOLDER_SECTIONS) await expect(page.locator(`#${id} [data-placeholder-badge]`)).toHaveText(/PLACEHOLDER/);
    await expect(page.locator("#why-abacus [data-placeholder-badge]")).toHaveCount(0);
  });

  test("keep every figure of the stats inside its own column", async ({ page }) => {
    await page.goto("/");
    await waitForReady(page);
    const overhangs = await page.locator("#stats .stats-item").evaluateAll((items) =>
      items.flatMap((item) => {
        const edge = item.getBoundingClientRect().right;
        const over = Math.max(...[...item.querySelectorAll("*")].map((part) => part.getBoundingClientRect().right)) - edge;
        return over > 0.5 ? [`"${item.textContent?.trim().slice(0, 30)}" by ${Math.round(over)}px`] : [];
      }),
    );
    expect(overhangs).toEqual([]);
  });

  test("never push the page sideways", async ({ page }) => {
    await page.goto("/");
    await waitForReady(page);
    await scrollGradually(page, await page.evaluate(() => document.documentElement.scrollHeight), 160);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  });

  test("have no serious accessibility finding as drawn, with each section settled on screen", async ({ page }) => {
    await page.goto("/");
    await waitForReady(page);
    const findings = [];
    for (const selector of NEW_SECTIONS) {
      await scrollToTopOf(page, selector.slice(1));
      await page.waitForTimeout(700);
      findings.push(...(await seriousAxeFindings(page, [selector])));
    }
    expect(findings).toEqual([]);
  });

  test.describe("the gallery strip", () => {
    test("asks for no photo before it is near, and for photos once it is", async ({ page }) => {
      const requested: string[] = [];
      page.on("request", (request) => {
        if (request.url().includes(GALLERY_FILES)) requested.push(request.url());
      });
      await page.goto("/", { waitUntil: "networkidle" });
      expect(requested, "photos asked for at the top of the page").toEqual([]);
      await scrollToTopOf(page, "gallery-strip");
      await expect.poll(() => requested.length, { message: "photos asked for once the strip is on screen" }).toBeGreaterThan(0);
    });

    test("names each photo once: the second pass of the loop is hidden from assistive tech", async ({ page }) => {
      await page.goto("/");
      await waitForReady(page);
      const strip = page.locator("#gallery-strip");
      await expect(strip.getByRole("list", { name: GALLERY_SECTION.listLabel }).getByRole("listitem")).toHaveCount(GALLERY.photos.length);
      const copyAlts = await strip.locator(".strip-copy[aria-hidden='true'] img").evaluateAll((images) => images.map((image) => image.getAttribute("alt")));
      expect(copyAlts).toEqual(GALLERY.photos.map(() => ""));
    });

    test("slides, and stops while the pointer is over it, while it has focus and with the switch on", async ({ page }) => {
      await page.goto("/");
      await waitForReady(page);
      await scrollToTopOf(page, "gallery-strip");
      expect((await animationOf(page, ".strip-track")).state).toBe("running");
      const before = await trackLeft(page);
      await page.waitForTimeout(1000);
      expect(before - (await trackLeft(page)), "px slid in a second").toBeGreaterThan(MOVING_PX);

      await page.locator(".strip-viewport").hover();
      await expect.poll(() => animationOf(page, ".strip-track").then((animation) => animation.state)).toBe("paused");
      const held = await trackLeft(page);
      await page.waitForTimeout(500);
      expect(Math.abs((await trackLeft(page)) - held), "px slid while held").toBeLessThan(1);
      await page.mouse.move(2, 2);
      await expect.poll(() => animationOf(page, ".strip-track").then((animation) => animation.state)).toBe("running");

      const pause = page.getByRole("switch", { name: GALLERY_SECTION.pauseLabel });
      await pause.focus();
      await expect.poll(() => animationOf(page, ".strip-track").then((animation) => animation.state), { message: "paused while focused" }).toBe("paused");
      await pause.blur();
      await expect.poll(() => animationOf(page, ".strip-track").then((animation) => animation.state)).toBe("running");

      await pause.check();
      await pause.blur();
      await expect(pause).toBeChecked();
      await expect.poll(() => animationOf(page, ".strip-track").then((animation) => animation.state), { message: "paused by the switch" }).toBe("paused");
      await pause.uncheck();
      await pause.blur();
      await expect.poll(() => animationOf(page, ".strip-track").then((animation) => animation.state)).toBe("running");
    });

    test.describe("with reduced motion", () => {
      test.use({ reducedMotion: "reduce" });

      test("does not move, has no second pass and no switch, and wraps its photos into rows within the screen", async ({ page }) => {
        await page.goto("/");
        await waitForReady(page);
        await scrollToTopOf(page, "gallery-strip");
        expect((await animationOf(page, ".strip-track")).name).toBe("none");
        await expect(page.locator(".strip-copy")).toBeHidden();
        await expect(page.getByRole("switch", { name: GALLERY_SECTION.pauseLabel })).toBeHidden();
        const { rows, width } = await page.evaluate(() => ({
          rows: new Set([...document.querySelectorAll(".strip-row:not(.strip-copy) .strip-photo")].map((photo) => Math.round(photo.getBoundingClientRect().top))).size,
          width: Math.max(...[...document.querySelectorAll(".strip-row:not(.strip-copy) .strip-photo")].map((photo) => photo.getBoundingClientRect().right)),
        }));
        expect(rows, "the photos wrap into more than one row").toBeGreaterThan(1);
        expect(width, "no photo runs past the screen").toBeLessThanOrEqual(page.viewportSize()!.width + 0.5);
      });
    });

    test.describe("without JavaScript", () => {
      test.use({ javaScriptEnabled: false });

      test("slides all the same, and the switch is there to stop it", async ({ page }) => {
        await page.goto("/");
        await waitForFonts(page);
        expect((await animationOf(page, ".strip-track")).name).toBe("strip-slide");
        await page.getByRole("switch", { name: GALLERY_SECTION.pauseLabel }).check({ force: true });
        await expect.poll(() => animationOf(page, ".strip-track").then((animation) => animation.state)).toBe("paused");
      });
    });
  });

  test.describe("the testimonials row", () => {
    test("scrolls by keyboard once it has focus, and shows each stand-in whole", async ({ page }) => {
      await page.goto("/");
      await waitForReady(page);
      await scrollToTopOf(page, "testimonials");
      const row = page.getByRole("group", { name: TESTIMONIALS_SECTION.regionLabel });
      await row.focus();
      await expect(row).toBeFocused();
      const before = await row.evaluate((scroller) => scroller.scrollLeft);
      await page.keyboard.press("ArrowRight");
      await expect.poll(() => row.evaluate((scroller) => scroller.scrollLeft), { message: "scrollLeft after ArrowRight" }).toBeGreaterThan(before);
      await expect(page.locator("#testimonials .testimonial blockquote").first()).toBeVisible();
    });

    test("has depth: the cards beside the active one step back", async ({ page }) => {
      await page.goto("/");
      await waitForReady(page);
      await scrollToTopOf(page, "testimonials");
      await page.waitForTimeout(500);
      // The figure carries the depth (a scaled list item would snap past the heading's edge).
      const opacities = await page.locator("#testimonials .testimonial-card").evaluateAll((cards) => cards.map((card) => Number(getComputedStyle(card).opacity)));
      expect(Math.min(...opacities), "a card steps back").toBeLessThan(0.95);
      expect(Math.max(...opacities), "a card is whole").toBeGreaterThan(0.99);
    });

    test.describe("with reduced motion", () => {
      test.use({ reducedMotion: "reduce" });

      test("keeps every card whole: nothing steps back", async ({ page }) => {
        await page.goto("/");
        await waitForReady(page);
        await scrollToTopOf(page, "testimonials");
        const opacities = await page.locator("#testimonials .testimonial-card").evaluateAll((cards) => cards.map((card) => Number(getComputedStyle(card).opacity)));
        expect(new Set(opacities)).toEqual(new Set([1]));
      });
    });
  });

  test.describe("with forced colours (Windows high contrast)", () => {
    test.use({ forcedColors: "active" });

    test("shows whether the Pause switch is on, in system colours", async ({ page }) => {
      await page.goto("/");
      await waitForReady(page);
      await scrollToTopOf(page, "gallery-strip");
      const pause = page.getByRole("switch", { name: GALLERY_SECTION.pauseLabel });
      const look = () => pause.evaluate((input) => ({ track: getComputedStyle(input).backgroundColor, thumb: getComputedStyle(input, "::before").backgroundColor }));
      const off = await look();
      await pause.check();
      // The track's colour eases over a moment (--duration-base): wait for it to land.
      await expect.poll(async () => (await look()).track, { message: "the track changes when the switch is turned on" }).not.toBe(off.track);
      const on = await look();
      expect(off.thumb, "off: the thumb stands out from the track").not.toBe(off.track);
      expect(on.thumb, "on: the thumb stands out from the track").not.toBe(on.track);
    });

    test("keeps every testimonial whole, and draws every card's edge", async ({ page }) => {
      await page.goto("/");
      await waitForReady(page);
      await scrollToTopOf(page, "testimonials");
      await page.waitForTimeout(500);
      // The figure in each list item carries both the depth (opacity, blur) and the edge.
      const cards = await page.locator("#testimonials .testimonial-card").evaluateAll((figures) =>
        figures.map((figure) => {
          const style = getComputedStyle(figure);
          return { opacity: Number(style.opacity), filter: style.filter, edgeStyle: style.outlineStyle, edgeWidth: parseFloat(style.outlineWidth), edgeColor: style.outlineColor };
        }),
      );
      expect(cards.length).toBeGreaterThan(0);
      for (const card of cards) {
        expect(card.opacity, "no dimming").toBe(1);
        expect(card.filter, "no blur").toBe("none");
        expect(card.edgeStyle, "the edge is drawn").toBe("solid");
        expect(card.edgeWidth, "at least 2px").toBeGreaterThanOrEqual(2);
        expect(card.edgeColor, "in a colour forced colours chose").not.toBe("rgba(0, 0, 0, 0)");
      }
    });
  });

  test.describe("the sections with reduced motion", () => {
    test.use({ reducedMotion: "reduce" });

    test("have no serious accessibility finding", async ({ page }) => {
      await page.goto("/");
      await waitForReady(page);
      expect(await seriousAxeFindings(page, NEW_SECTIONS)).toEqual([]);
    });
  });
});

test.describe("what is real on the page", () => {
  test.skip(PUBLISHED_ONLY, "Against the placeholder build only (npm run build:e2e)");

  for (const javaScriptEnabled of [true, false]) {
    test.describe(javaScriptEnabled ? "with JavaScript" : "without JavaScript", () => {
      test.use({ javaScriptEnabled });

      test("adds up the sample round, its total behind a plain disclosure", async ({ page }) => {
        await page.goto("/");
        await waitForFonts(page);
        const numbers = WHY_ABACUS.sample.numbers;
        const sum = String(numbers.reduce((total, number) => total + number, 0));
        await expect(page.locator("#why-abacus .sample-number")).toHaveText(numbers.map(String));
        const total = page.locator("#why-abacus .sample-total");
        await expect(total).toBeHidden();
        await expect(total, "the total is real maths").toHaveText(sum);
        // With JavaScript the Flash Anzan game takes the sample's place once the page has loaded
        // (flash-game.spec.ts), so the disclosure is opened without it.
        if (javaScriptEnabled) return;
        await page.locator("#why-abacus summary").click();
        await expect(total).toBeVisible();
      });

      test("shows every stat as a final figure with its month", async ({ page }) => {
        await page.goto("/");
        await waitForFonts(page);
        for (const stat of STATS.items) {
          const item = page.locator("#stats .stats-item").filter({ hasText: stat.label });
          await expect(item).toContainText(stat.value.toLocaleString("en-IN"));
          await expect(item).toContainText(formatMonth(stat.asOf));
          if (stat.suffix) await expect(item).toContainText(stat.suffix);
        }
      });
    });
  }
});

test.describe("headings and markers in their final pose", () => {
  test.skip(PUBLISHED_ONLY, "Against the placeholder build only (npm run build:e2e)");

  const REST = /^(none|matrix\(1, 0, 0, 1, 0, 0\))$/;
  const heading = (page: Page) => page.locator("#why-abacus .rise-text").first();
  const markerLine = (page: Page) => page.locator("#why-abacus .marker-line path").first();
  const markerState = (page: Page) =>
    markerLine(page).evaluate((path) => {
      const style = getComputedStyle(path);
      return { name: style.animationName, dash: style.strokeDasharray, offset: style.strokeDashoffset };
    });

  test("settle once the heading is on screen: the text sits in place and the marker is drawn", async ({ page }) => {
    await page.goto("/");
    await waitForReady(page);
    await scrollToTopOf(page, "why-abacus");
    await expect.poll(() => heading(page).evaluate((text) => getComputedStyle(text).transform), { timeout: 5000 }).toMatch(REST);
    await expect.poll(async () => (await markerState(page)).offset, { timeout: 5000 }).toBe("0px");
  });

  test("keep a marked phrase on the screen at twice the text size, wrapping inside itself if it must", async ({ page }) => {
    await page.goto("/");
    await waitForReady(page);
    await page.addStyleTag({ content: "html { font-size: 200%; }" });
    for (const id of ["why-abacus", JOURNEY_END_ID]) {
      await scrollToTopOf(page, id);
      const { left, right } = await page.locator(`#${id} .marker`).first().evaluate((marker) => {
        const box = marker.getBoundingClientRect();
        return { left: box.left, right: box.right };
      });
      expect(left, `${id}: the phrase starts on screen`).toBeGreaterThanOrEqual(-0.5);
      expect(right, `${id}: the phrase ends on screen`).toBeLessThanOrEqual(page.viewportSize()!.width + 0.5);
    }
  });

  test.describe("with reduced motion", () => {
    test.use({ reducedMotion: "reduce" });

    test("are final from the start: nothing slides, the marker is whole", async ({ page }) => {
      await page.goto("/");
      await waitForReady(page);
      expect(await heading(page).evaluate((text) => getComputedStyle(text).transform)).toMatch(REST);
      expect(await markerState(page)).toEqual({ name: "none", dash: "none", offset: "0px" });
    });
  });

  test.describe("without JavaScript or motion", () => {
    test.use({ javaScriptEnabled: false, reducedMotion: "reduce" });

    test("are final too", async ({ page }) => {
      await page.goto("/");
      await waitForFonts(page);
      expect(await heading(page).evaluate((text) => getComputedStyle(text).transform)).toMatch(REST);
      expect((await markerState(page)).dash).toBe("none");
    });
  });
});

test.describe("JourneyEnd's beads", () => {
  test.skip(PUBLISHED_ONLY, "Against the placeholder build only (npm run build:e2e)");

  const BEADS = `#${JOURNEY_END_ID} .end-bead`;
  const driftOf = (page: Page) => page.locator(BEADS).evaluateAll((beads) => beads.map((bead) => `${getComputedStyle(bead).translate} ${getComputedStyle(bead).rotate}`));

  /** Scrolls so JourneyEnd's top is `fromTop` px below the top of the screen. */
  const placeEndAt = async (page: Page, fromTop: number) => {
    const target = await page.evaluate(
      ({ id, offset }) => Math.round(window.scrollY + document.getElementById(id)!.getBoundingClientRect().top - offset),
      { id: JOURNEY_END_ID, offset: fromTop },
    );
    await scrollToY(page, target);
    await page.waitForTimeout(300);
  };

  /** Each bead whose box overlaps the heading, the paragraph or a button, as "bead 3 over h2". */
  const beadsOverText = (page: Page) =>
    page.evaluate((id) => {
      const end = document.getElementById(id)!;
      const text = [...end.querySelectorAll("h2, p, a")].map((element) => ({ name: element.tagName.toLowerCase(), box: element.getBoundingClientRect() }));
      return [...end.querySelectorAll(".end-bead")].flatMap((bead, index) => {
        const a = bead.getBoundingClientRect();
        return text
          .filter(({ box: b }) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top)
          .map(({ name }) => `bead ${index + 1} over ${name}`);
      });
    }, JOURNEY_END_ID);

  test("are eight, and ignore the pointer", async ({ page }) => {
    await page.goto("/");
    await waitForReady(page);
    await expect(page.locator(BEADS)).toHaveCount(8);
    expect(await page.locator(".end-beads").evaluate((beads) => getComputedStyle(beads).pointerEvents)).toBe("none");
  });

  test("stand in the margins, clear of the text and the buttons, from 1024px, even with larger text", async ({ page }) => {
    test.skip(page.viewportSize()!.width < 1024, "Below 1024px the beads sit in bands above and below the content");
    await page.goto("/");
    await waitForReady(page);
    for (const rootSize of ["100%", "150%", "200%"]) {
      await page.addStyleTag({ content: `html { font-size: ${rootSize}; }` });
      // The beads drift up and down with the scroll: look at two places in it, the way a visitor passes by.
      for (const fromTop of [300, -100]) {
        await placeEndAt(page, fromTop);
        expect(await beadsOverText(page), `root text ${rootSize}, JourneyEnd ${fromTop}px from the top`).toEqual([]);
      }
    }
  });

  test("drift with the scroll, and only with the scroll", async ({ page }) => {
    await page.goto("/");
    await waitForReady(page);
    await placeEndAt(page, 400);
    const entering = await driftOf(page);
    await placeEndAt(page, -100);
    const leaving = await driftOf(page);
    expect(leaving, "the beads moved as the section scrolled").not.toEqual(entering);
    await placeEndAt(page, 400);
    expect(await driftOf(page), "back where they were, as they were").toEqual(entering);
  });

  test.describe("with reduced motion", () => {
    test.use({ reducedMotion: "reduce" });

    test("hold still", async ({ page }) => {
      await page.goto("/");
      await waitForReady(page);
      await placeEndAt(page, 400);
      const entering = await driftOf(page);
      await placeEndAt(page, -100);
      expect(await driftOf(page)).toEqual(entering);
      // Only their own turn (--turn) shows: nothing is translated.
      expect(entering.filter((state) => !state.startsWith("none "))).toEqual([]);
    });
  });
});

test.describe("how the page loads and moves", () => {
  test.skip(PUBLISHED_ONLY, "Against the placeholder build only (npm run build:e2e)");

  /** The element the largest paint was of, by tag. */
  const largestPaintTag = (page: Page) =>
    page.evaluate(
      () =>
        new Promise<string>((resolve) => {
          new PerformanceObserver((list) => {
            const entries = list.getEntries() as (PerformanceEntry & { element: Element | null })[];
            resolve(entries.at(-1)?.element?.tagName ?? "none");
          }).observe({ type: "largest-contentful-paint", buffered: true });
          // A page with nothing buffered never calls back.
          setTimeout(() => resolve("none"), 1000);
        }),
    );

  for (const landing of ["/", "/#why-abacus", "/#testimonials", "/#journey"]) {
    test(`paints no gallery photo first and shifts nothing, landing on ${landing}`, async ({ page }) => {
      await page.goto(landing);
      await waitForReady(page);
      await page.waitForTimeout(800);
      expect(await largestPaintTag(page), "the largest paint").not.toBe("IMG");
      const { total, shifts } = await layoutShifts(page);
      expect(total, shifts.join("\n")).toBeLessThan(CLS_LIMIT);
    });
  }

  test("shifts nothing while a reader scrolls the page from the hero to the end", async ({ page }) => {
    test.setTimeout(90_000);
    await page.goto("/");
    await waitForReady(page);
    await scrollGradually(page, await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight), 120);
    await page.waitForTimeout(500);
    const { total, shifts } = await layoutShifts(page);
    expect(total, shifts.join("\n")).toBeLessThan(CLS_LIMIT);
  });
});
