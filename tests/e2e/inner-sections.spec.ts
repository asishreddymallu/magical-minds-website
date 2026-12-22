import type { Locator, Page } from "@playwright/test";
import { expect, test } from "./fixtures";
import { CLS_LIMIT, layoutShifts, waitForReady } from "./helpers";

/**
 * The sections of About, Programs and Competitions (docs/PLAN.md, Phase 7b). Against the gate's build, which shows
 * placeholders, so every gated section is there with its badge. What production leaves out of them is
 * checked by published-pages.spec.ts (E2E_CONTENT=published).
 */

const PUBLISHED_ONLY = process.env.E2E_CONTENT === "published";

/** The h2s of each page, in order, in a build that shows placeholders. */
const HEADINGS = {
  "/about": ["Meet Latha", "Online, twice a week", "How we teach"],
  "/programs": ["One level at a time, to the stars", "The same way at every level"],
  "/competitions": ["From registration to exam day", "Senior and Junior", "Our champions"],
} as const;
const LEVEL_NAMES = ["Starters", "Movers", "Riders", "Racers", "Flyers", "Endeavours", "Achievers", "Stars"];

const headings = (page: Page) => page.locator("main h2").evaluateAll((all) => all.map((h2) => h2.textContent?.trim()));

/** Text that reaches past either side of the screen, or past its own box (a clipped word). */
const overhangs = (page: Page) =>
  page.locator("main :is(p, h1, h2, h3, h4, dt, dd, figcaption, time, .week-day, .path-mark, .ledger-winner)").evaluateAll((elements) => {
    const width = document.documentElement.clientWidth;
    return elements
      .filter((element) => {
        if (element.closest(".program-index-list")) return false;
        const { left, right } = element.getBoundingClientRect();
        // The marker's line is drawn 0.04em past each side of its phrase (home-sections.css): a heading it
        // fills to the edge is a few px wider inside than out. That is the picture, not a clipped word.
        const lineOvershoot = element.querySelector(".marker-line") ? 8 : 0.5;
        return left < -0.5 || right > width + 0.5 || element.scrollWidth > element.clientWidth + lineOvershoot;
      })
      .map((element) => `${element.tagName}: ${element.textContent?.trim().slice(0, 40)}`);
  });

const topOf = (locator: Locator) => locator.evaluate((element) => element.getBoundingClientRect().top);

test.describe("inner page sections", () => {
  test.skip(PUBLISHED_ONLY, "Against the gate's build (placeholders shown)");

  for (const [path, expected] of Object.entries(HEADINGS)) {
    test.describe(path, () => {
      test("has its sections in order, one marker in an h2 and none in the H1", async ({ page }) => {
        await page.goto(path);
        await waitForReady(page);

        expect(await headings(page)).toEqual(expected);
        await expect(page.locator("main .marker")).toHaveCount(1);
        await expect(page.locator("main h2 .marker")).toHaveCount(1);
        await expect(page.locator("main h1 .marker")).toHaveCount(0);
      });

      test("fits the screen at 320px, and at 375px with text at twice the size: nothing in its sections runs off it or is clipped", async ({ page, isMobile }) => {
        test.skip(!isMobile, "Checked on the phone project");
        await page.goto(path);
        await waitForReady(page);
        // The page's own sections: the navbar, the footer and the intro's demo button are shared with every page.
        const sidewaysSections = () =>
          page.locator("main > section").evaluateAll((all) => all.filter((section) => section.scrollWidth > section.clientWidth + 0.5).map((section) => section.id));

        await page.setViewportSize({ width: 320, height: 640 });
        expect(await sidewaysSections(), "sections that scroll sideways at 320px").toEqual([]);
        expect(await overhangs(page), "at 320px").toEqual([]);

        await page.setViewportSize({ width: 375, height: 812 });
        await page.evaluate(() => (document.documentElement.style.fontSize = "200%"));
        await expect.poll(() => page.locator("h1").evaluate((h1) => parseFloat(getComputedStyle(h1).fontSize))).toBeGreaterThan(48);
        expect(await sidewaysSections(), "sections that scroll sideways at 200% text").toEqual([]);
        expect(await overhangs(page), "at 200% text").toEqual([]);
      });
    });
  }

  test.describe("/about", () => {
    test("marks Tuesday and Thursday on a week of seven, and says so to screen readers", async ({ page }) => {
      await page.goto("/about");
      await waitForReady(page);
      const days = page.locator(".week-day");

      await expect(days).toHaveCount(7);
      await expect(page.locator(".week-day[data-class]")).toHaveCount(2);
      await expect(days.nth(1)).toContainText("Tuesday, class day");
      await expect(days.nth(0).locator(".sr-only")).toHaveText("Monday");
      await expect(page.locator("figcaption")).toContainText("Tuesday and Thursday");
    });

    test("shows each day by its initial on a phone and by three letters from tablet width", async ({ page, isMobile }) => {
      await page.goto("/about");
      await waitForReady(page);
      const monday = page.locator(".week-day").first();

      await expect(monday.locator(isMobile ? ".week-initial" : ".week-abbr")).toBeVisible();
      await expect(monday.locator(isMobile ? ".week-abbr" : ".week-initial")).toBeHidden();
    });

    test("keeps the days round on a phone, even with text at twice the size", async ({ page, isMobile }) => {
      test.skip(!isMobile, "Checked on the phone project");
      await page.goto("/about");
      await waitForReady(page);
      await page.setViewportSize({ width: 375, height: 812 });
      await page.evaluate(() => (document.documentElement.style.fontSize = "200%"));
      await expect.poll(() => page.locator("h1").evaluate((h1) => parseFloat(getComputedStyle(h1).fontSize))).toBeGreaterThan(48);

      const sizes = await page.locator(".week-day").evaluateAll((days) => days.map((day) => day.getBoundingClientRect()).map(({ width, height }) => Math.abs(width - height)));
      expect(Math.max(...sizes), "each day is as tall as it is wide").toBeLessThan(1);
    });

    test("states the confirmed facts and links on to the programs", async ({ page }) => {
      await page.goto("/about");
      await waitForReady(page);
      const classes = page.locator("#classes");

      await expect(classes).toContainText("online, twice a week");
      await expect(classes).toContainText("numbered batches");
      await expect(classes.getByRole("link", { name: "See the eight levels" })).toHaveAttribute("href", "/programs");
    });
  });

  test.describe("/programs", () => {
    test("has a row for each level, in order, each with its sum and abacus, the last without one", async ({ page }) => {
      await page.goto("/programs");
      await waitForReady(page);
      const rows = page.locator(".program-row");

      await expect(rows).toHaveCount(8);
      await expect(rows.locator("h3")).toHaveText(LEVEL_NAMES);
      for (const [index] of LEVEL_NAMES.entries()) await expect(rows.nth(index).locator(".journey-eyebrow").first()).toContainText(`Level ${index + 1}`);
      await expect(rows.locator("[data-answer]")).toHaveCount(8);
      await expect(rows.locator(".journey-abacus")).toHaveCount(7);
      await expect(rows.last().locator(".journey-abacus")).toHaveCount(0);
      await expect(rows.first().locator(".journey-sum .sr-only")).toHaveText("A sum like this: 3 plus 4 equals 7");
      // The abacus draws: its body comes from the sprite, so a missing sprite would leave an empty box.
      const box = await rows.first().locator(".journey-abacus").boundingBox();
      expect(box?.height ?? 0).toBeGreaterThan(80);
    });

    test("puts each level in its own sky, from ivory to deep night, with the gold line through the badges and starting and ending at the first and last", async ({ page }) => {
      await page.goto("/programs");
      await waitForReady(page);
      const rows = page.locator(".program-row");
      const background = (row: Locator) => row.evaluate((element) => getComputedStyle(element).backgroundColor);
      const pieces = (row: Locator) =>
        row.locator(".journey-badge").evaluate((badge) => ({
          above: getComputedStyle(badge, "::before").content,
          below: getComputedStyle(badge, "::after").content,
        }));

      expect(await background(rows.first())).toBe("rgb(250, 248, 243)");
      expect(await background(rows.last())).toBe("rgb(7, 11, 61)");
      expect(await pieces(rows.first())).toEqual({ above: "none", below: '""' });
      expect(await pieces(rows.nth(3))).toEqual({ above: '""', below: '""' });
      expect(await pieces(rows.last())).toEqual({ above: '""', below: "none" });
    });

    test("lists the eight levels as links in an index, scrolling and snapping on a phone, laid out whole from tablet width", async ({ page, isMobile }) => {
      await page.goto("/programs");
      await waitForReady(page);
      const index = page.getByRole("navigation", { name: "Jump to a level" });
      const list = index.locator(".program-index-list");

      await expect(index.getByRole("link")).toHaveText(LEVEL_NAMES);
      const { overflows, snap } = await list.evaluate((element) => ({
        overflows: element.scrollWidth > element.clientWidth + 1,
        snap: getComputedStyle(element).scrollSnapType,
      }));
      expect(overflows, "the row scrolls on a phone only").toBe(isMobile);
      if (isMobile) expect(snap).toContain("x mandatory");
      expect(await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth), "the page itself never scrolls sideways").toBe(false);
    });

    test("each index link lands its level at the top of the screen", async ({ page }) => {
      await page.goto("/programs");
      await waitForReady(page);

      for (const name of ["Racers", "Stars"]) {
        await page.getByRole("navigation", { name: "Jump to a level" }).getByRole("link", { name }).click();
        const row = page.locator(`#${name.toLowerCase()}`);
        await expect.poll(() => topOf(row).then(Math.abs), { message: `${name} lands at the top` }).toBeLessThan(3);
      }
    });

    test("a link to a level lands with no layout shift", async ({ page }) => {
      await page.goto("/programs#racers");
      await waitForReady(page);
      await expect.poll(() => topOf(page.locator("#racers")).then(Math.abs)).toBeLessThan(3);

      const shifts = await layoutShifts(page);
      expect(shifts.total, shifts.shifts.join("\n")).toBeLessThan(CLS_LIMIT);
    });

    test("lays a level out as the Journey does between 768 and 1023px: the scene across the top, the words and the sum side by side", async ({ page, isMobile }) => {
      test.skip(isMobile, "The phone project has no tablet width; the others resize to one");
      await page.setViewportSize({ width: 820, height: 1180 });
      await page.goto("/programs");
      await waitForReady(page);
      const box = (selector: string) => page.locator(`#racers ${selector}`).boundingBox();
      const [scene, copy, work] = await Promise.all([box(".journey-scene"), box(".journey-copy"), box(".journey-work")]);

      expect(scene && copy && work).toBeTruthy();
      expect(scene!.y + scene!.height, "the scene is above the words").toBeLessThanOrEqual(copy!.y + 1);
      expect(work!.x, "the sum is beside the words").toBeGreaterThan(copy!.x + copy!.width - 1);
      expect(Math.abs(work!.y - copy!.y), "on one line").toBeLessThan(40);
      expect(await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth), "sideways scroll").toBe(false);
    });

    test("shows the academy's details under each name, with a badge while they are placeholders", async ({ page }) => {
      await page.goto("/programs");
      await waitForReady(page);

      await expect(page.locator(".program-facts")).toHaveCount(8);
      await expect(page.locator(".program-row [data-placeholder-badge]")).toHaveCount(8);
      await expect(page.locator(".program-row").first().locator(".program-skills li")).not.toHaveCount(0);
    });

    test("says how every level is taught, then calls for a demo in words alone", async ({ page }) => {
      await page.goto("/programs");
      await waitForReady(page);
      const format = page.locator("#format");

      await expect(format).toContainText("numbered batches");
      await expect(format).toContainText("Book a free demo class. We will find the right starting level for your child.");
      await expect(format.getByRole("link")).toHaveCount(0);
    });

    test.describe("without JavaScript", () => {
      test.use({ javaScriptEnabled: false });

      test("draws every level, sum and abacus the same", async ({ page }) => {
        await page.goto("/programs");

        await expect(page.locator(".program-row")).toHaveCount(8);
        await expect(page.locator(".program-row .journey-abacus").first()).toBeVisible();
        await expect(page.locator("#racers [data-answer]")).toHaveText("627");
      });
    });
  });

  test.describe("/competitions", () => {
    test("goes register, practice papers, extra classes, exam day, down the page on a phone and across it from tablet width", async ({ page, isMobile }) => {
      await page.goto("/competitions");
      await waitForReady(page);
      const stops = page.locator(".path-stop");

      await expect(stops.locator("h3")).toHaveText(["Register", "Practice papers", "Extra classes", "Exam day"]);
      await expect(stops.last()).toContainText("The exam itself is held offline.");
      const tops = await stops.evaluateAll((all) => all.map((stop) => Math.round(stop.getBoundingClientRect().top)));
      if (isMobile) expect(tops, "stacked").toEqual([...tops].sort((a, b) => a - b));
      else expect(new Set(tops).size, "in one row").toBe(1);
      if (isMobile) expect(new Set(tops).size).toBe(4);
    });

    test("names Senior and Junior with their ages, then lists the winners, the latest year first", async ({ page }) => {
      await page.goto("/competitions");
      await waitForReady(page);

      await expect(page.locator(".cat-name")).toHaveText(["Senior", "Junior"]);
      await expect(page.locator(".ledger-numeral")).toHaveText(["2026", "2025"]);
      await expect(page.locator(".ledger-year").first().locator("h4")).toHaveText(["Senior", "Junior"]);
      // The cut-offs and the winners, each with its badge; the next competition has no section.
      await expect(page.locator("main [data-placeholder-badge]")).toHaveCount(2);
    });

    test("has no section for a next competition until one is scheduled", async ({ page }) => {
      await page.goto("/competitions");
      await waitForReady(page);

      await expect(page.locator("#next")).toHaveCount(0);
    });
  });
});
