import type { Locator, Page } from "@playwright/test";
import { FAQ_GROUPS } from "../../src/content/faq";
import { DEMO_CTA } from "../../src/content/site";
import { seriousAxeFindings } from "./axe";
import { expect, test } from "./fixtures";
import { CLS_LIMIT, layoutShifts, waitForReady } from "./helpers";

/**
 * The sections of About, Programs, Competitions (docs/PLAN.md, Phase 7b), and of the FAQ, Contact and legal pages (7c). Against the gate's build, which shows
 * placeholders, so every gated section is there with its badge. What production leaves out of them is
 * checked by published-pages.spec.ts (E2E_CONTENT=published).
 */

const PUBLISHED_ONLY = process.env.E2E_CONTENT === "published";

/** The h2s of each page, in order, in a build that shows placeholders. */
const HEADINGS = {
  "/about": ["Meet Latha", "Online, twice a week", "How we teach"],
  "/programs": ["From Starters to the stars", "The same way at every level"],
  "/competitions": ["From registration to exam day", "Senior and Junior", "Our champions"],
  "/faq": [...FAQ_GROUPS.map(({ heading }) => heading), "Still wondering?"],
  "/contact": ["Book a free demo", "Ways to reach us", "Already a student?"],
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

/* ---- 7c: the FAQ, Contact and the legal pages ---- */

const QUESTIONS = FAQ_GROUPS.flatMap(({ questions }) => questions);
/** A question whose answer is a draft from the confirmed facts: a real sentence to read in the page. */
const A_LEVELS_QUESTION = QUESTIONS.find(({ id }) => id === "how-many-levels")!;
/** The 8px a heading with a marker may be wider inside than out (see `overhangs`), and 0.5 otherwise. */
const SECTION_SLACK = 0.5;

/** The sections of `main`, nested ones too, that scroll sideways. */
const sidewaysSections = (page: Page) =>
  page.locator("main section").evaluateAll((all, slack) => all.filter((section) => section.scrollWidth > section.clientWidth + slack).map((section) => section.id), SECTION_SLACK);

test.describe("the FAQ", () => {
  test.skip(PUBLISHED_ONLY, "Against the gate's build (placeholders shown)");

  test("groups its questions under the five h2s, each a native <details> with the question's id, closed to begin with", async ({ page }) => {
    await page.goto("/faq");
    await waitForReady(page);

    for (const group of FAQ_GROUPS) {
      const section = page.locator(`section#${group.id}`);
      await expect(section.getByRole("heading", { level: 2 })).toHaveText(group.heading);
      await expect(section.locator("details")).toHaveCount(group.questions.length);
    }
    await expect(page.locator("details[open]")).toHaveCount(0);
    await expect(page.locator("details > summary")).toHaveCount(QUESTIONS.length);
    for (const { id, answer } of QUESTIONS) {
      await expect(page.locator(`details#${id} .faq-answer`), id).toHaveText(answer);
      await expect(page.locator(`details#${id} .faq-answer`), `${id} is hidden while closed`).toBeHidden();
    }
  });

  test("opens and closes a question by click and by keyboard, the answer showing only while it is open", async ({ page }) => {
    await page.goto("/faq");
    await waitForReady(page);
    const item = page.locator(`details#${A_LEVELS_QUESTION.id}`);
    const summary = item.locator("summary");
    const answer = item.locator(".faq-answer");

    await summary.click();
    await expect(item).toHaveJSProperty("open", true);
    await expect(answer).toBeVisible();
    await summary.click();
    await expect(item).toHaveJSProperty("open", false);
    await expect(answer).toBeHidden();

    await summary.focus();
    await page.keyboard.press("Enter");
    await expect(item).toHaveJSProperty("open", true);
    await page.keyboard.press("Space");
    await expect(item).toHaveJSProperty("open", false);
  });

  test("has a tap target of at least 44px in every summary, and a visible focus ring", async ({ page }) => {
    await page.goto("/faq");
    await waitForReady(page);
    const heights = await page.locator("details > summary").evaluateAll((all) => all.map((summary) => summary.getBoundingClientRect().height));

    expect(Math.min(...heights)).toBeGreaterThanOrEqual(44);
    await page.locator("details > summary").first().focus();
    await expect(page.locator("details > summary").first()).toHaveCSS("outline-style", "solid");
  });

  test("a link to a question lands it under the navbar and marks it, closed, with no layout shift", async ({ page }) => {
    await page.goto(`/faq#${A_LEVELS_QUESTION.id}`);
    await waitForReady(page);
    const item = page.locator(`details#${A_LEVELS_QUESTION.id}`);

    // Opening it for the visitor would push the groups below it down after the first paint: it stays closed.
    await expect(item).toHaveJSProperty("open", false);
    await expect(item.locator("summary")).toBeInViewport();
    await expect.poll(() => topOf(item.locator("summary")).then(Math.round)).toBeGreaterThan(60);
    await expect.poll(() => topOf(item.locator("summary")).then(Math.round)).toBeLessThan(200);
    await expect(item).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
    await expect(item.locator("summary")).not.toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
    await expect(item.locator("summary")).toHaveCSS("outline-style", "solid");
    const shifts = await layoutShifts(page);
    expect(shifts.total, shifts.shifts.join("\n")).toBeLessThan(CLS_LIMIT);

    await item.locator("summary").click();
    await expect(item.locator(".faq-answer")).toBeVisible();
  });

  test("marks each unsigned answer with the badge, and has no structured data while none is published", async ({ page }) => {
    await page.goto("/faq");
    await waitForReady(page);

    await expect(page.locator("details [data-placeholder-badge]")).toHaveCount(QUESTIONS.length);
    await expect(page.locator('script[type="application/ld+json"]')).toHaveCount(0);
  });

  test("ends with 'Still wondering?': WhatsApp, a new tab, and the contact page", async ({ page }) => {
    await page.goto("/faq");
    await waitForReady(page);
    const section = page.locator("#still-wondering");

    await expect(section.getByRole("link", { name: /Message us on WhatsApp/ })).toHaveAttribute("href", /^https:\/\/wa\.me\//);
    await expect(section.getByRole("link", { name: /Message us on WhatsApp/ })).toHaveAttribute("target", "_blank");
    await expect(section.getByRole("link", { name: "Contact us" })).toHaveAttribute("href", "/contact");
    await expect(section.locator(".marker")).toHaveText("wondering");
  });

  test("has no serious accessibility issue with every answer open", async ({ page }) => {
    await page.goto("/faq");
    await waitForReady(page);
    await page.locator("details").evaluateAll((all) => all.forEach((item) => ((item as HTMLDetailsElement).open = true)));

    expect(await seriousAxeFindings(page)).toEqual([]);
  });

  test("fits the screen at 320px, and at 375px with text at twice the size, every answer open", async ({ page, isMobile }) => {
    test.skip(!isMobile, "Checked on the phone project");
    await page.goto("/faq");
    await waitForReady(page);
    await page.locator("details").evaluateAll((all) => all.forEach((item) => ((item as HTMLDetailsElement).open = true)));

    await page.setViewportSize({ width: 320, height: 640 });
    expect(await sidewaysSections(page), "sections that scroll sideways at 320px").toEqual([]);
    await page.setViewportSize({ width: 375, height: 812 });
    await page.evaluate(() => (document.documentElement.style.fontSize = "200%"));
    await expect.poll(() => page.locator("h1").evaluate((h1) => parseFloat(getComputedStyle(h1).fontSize))).toBeGreaterThan(48);
    expect(await sidewaysSections(page), "sections that scroll sideways at 200% text").toEqual([]);
    expect(await overhangs(page), "at 200% text").toEqual([]);
  });

  test.describe("without JavaScript", () => {
    test.use({ javaScriptEnabled: false });

    test("a question still opens and closes, and a link to one still lands on it", async ({ page }) => {
      await page.goto("/faq");
      const item = page.locator(`details#${A_LEVELS_QUESTION.id}`);
      await item.locator("summary").click();
      await expect(item.locator(".faq-answer")).toBeVisible();
      await item.locator("summary").click();
      await expect(item.locator(".faq-answer")).toBeHidden();

      await page.goto(`/faq#${A_LEVELS_QUESTION.id}`);
      await expect(item.locator("summary")).toBeInViewport();
    });
  });
});

test.describe("the contact page", () => {
  test.skip(PUBLISHED_ONLY, "Against the gate's build (placeholders shown)");

  test("holds the booking form in its slot (8c), with the WhatsApp message under the phone for families outside India", async ({ page }) => {
    await page.goto("/contact");
    await waitForReady(page);
    const slot = page.locator("#book-demo");
    const link = slot.locator("#demo-phone-message").getByRole("link", { name: /Message us on WhatsApp/ });

    await expect(slot).toHaveAttribute("data-cta-zone", "");
    await expect(slot).toHaveAttribute("data-demo-slot", "form");
    await expect(slot.locator("form")).toHaveCount(1);
    await expect(link).toHaveAttribute("target", "_blank");
    expect(decodeURIComponent((await link.getAttribute("href")) ?? "")).toMatch(/^https:\/\/wa\.me\/\d+\?text=Hi! I'd like to book a free demo class for my child\.$/);
    await expect(slot.locator(".marker")).toHaveText("free demo");
  });

  test("reserves the empty form's height for the slot, so nothing below it moves as the page settles", async ({ page, isMobile }) => {
    await page.goto("/contact");
    await waitForReady(page);
    const root = await page.evaluate(() => parseFloat(getComputedStyle(document.documentElement).fontSize));
    const box = (await page.locator("#book-demo .demo-slot").boundingBox())!;
    // The open slot's floor (contact-css.ts): the empty form, measured at 375px and from 768px (8c).
    const floor = (isMobile ? 74 : 50) * root;

    expect(box.height).toBeGreaterThanOrEqual(floor - 1);
    // The panel's own height, not its content's: it holds before the form's fonts or scripts arrive.
    const reserved = await page.locator("#book-demo .demo-slot").evaluate((panel) => getComputedStyle(panel).minHeight);
    expect(parseFloat(reserved)).toBeCloseTo(floor, 0);
  });

  test("keeps the form's button inside the panel at 320px and at twice the text size", async ({ page, isMobile }) => {
    test.skip(!isMobile, "Checked on the phone project");
    await page.goto("/contact");
    await waitForReady(page);
    const inside = async () => {
      const panel = (await page.locator("#book-demo .demo-slot").boundingBox())!;
      const button = (await page.locator("#book-demo button[type='submit']").boundingBox())!;
      return button.x >= panel.x - 0.5 && button.x + button.width <= panel.x + panel.width + 0.5;
    };

    expect(await inside()).toBe(true);
    await page.setViewportSize({ width: 320, height: 640 });
    expect(await inside(), "at 320px").toBe(true);
    await page.setViewportSize({ width: 375, height: 812 });
    await page.evaluate(() => (document.documentElement.style.fontSize = "200%"));
    await expect.poll(() => page.locator("h1").evaluate((h1) => parseFloat(getComputedStyle(h1).fontSize))).toBeGreaterThan(48);
    expect(await inside(), "at 200% text").toBe(true);
    expect(await sidewaysSections(page), "sections that scroll sideways at 200% text").toEqual([]);
  });

  test("lists each channel, then when it replies, and a way in for students", async ({ page }) => {
    await page.goto("/contact");
    await waitForReady(page);
    const channels = page.locator("#channels");

    await expect(channels.locator("[data-channel]")).toHaveCount(5);
    await expect(channels.locator('[data-channel="whatsapp"] a')).toHaveAttribute("href", /^https:\/\/wa\.me\//);
    await expect(channels.locator('[data-channel="phone"] a')).toHaveAttribute("href", /^tel:\+/);
    await expect(channels.locator('[data-channel="email"] a')).toHaveAttribute("href", /^mailto:/);
    await expect(channels.locator('[data-channel="social"] a')).toHaveCount(3);
    await expect(channels.locator('[data-channel="hours"]')).toContainText("PLACEHOLDER");
    await expect(page.locator("#students").getByRole("link", { name: "Login" })).toHaveAttribute("href", /^https?:\/\//);
    await expect(page.locator("main [data-placeholder-badge]")).toHaveCount(2);
  });

  test("draws no map: the classes are online", async ({ page }) => {
    await page.goto("/contact");
    await waitForReady(page);

    await expect(page.locator("main iframe, main [data-map], main img[alt*='map' i]")).toHaveCount(0);
  });

  test("lets the slot's own call stand in for the footer's: that strip is gone here, and on every other page it stays", async ({ page }) => {
    await page.goto("/contact");
    await waitForReady(page);
    await expect(page.locator("[data-footer-cta]")).toBeHidden();

    await page.goto("/about");
    await waitForReady(page);
    await expect(page.locator("[data-footer-cta]")).toBeAttached();
    await expect(page.locator("[data-footer-cta]")).toBeVisible();
  });

  test("lands /contact#book-demo on the slot, under the navbar, with no layout shift", async ({ page }) => {
    await page.goto(`/contact#book-demo`);
    await waitForReady(page);

    await expect.poll(() => topOf(page.locator("#book-demo"))).toBeGreaterThan(0);
    await expect.poll(() => topOf(page.locator("#book-demo")).then(Math.round)).toBeLessThan(140);
    const shifts = await layoutShifts(page);
    expect(shifts.total, shifts.shifts.join("\n")).toBeLessThan(CLS_LIMIT);
  });

  test("takes a demo link on another page to the slot", async ({ page }) => {
    await page.goto("/about");
    await waitForReady(page);
    await page.getByRole("contentinfo").getByRole("link", { name: DEMO_CTA.label }).click();

    await expect(page).toHaveURL(new RegExp(`${DEMO_CTA.href}$`));
    await expect.poll(() => topOf(page.locator("#book-demo")).then(Math.round), { timeout: 8000 }).toBeLessThan(140);
    await expect.poll(() => topOf(page.locator("#book-demo")).then(Math.round), { timeout: 8000 }).toBeGreaterThan(-1);
  });

  test("has no serious accessibility issue", async ({ page }) => {
    await page.goto("/contact");
    await waitForReady(page);

    expect(await seriousAxeFindings(page)).toEqual([]);
  });
});

test.describe("the legal pages (D32)", () => {
  test.skip(PUBLISHED_ONLY, "Against the gate's build (placeholders shown)");

  for (const [path, expectedHeadings] of [
    ["/privacy", ["Who we are", "What we ask for", "Why we ask", "Who sees it", "How long we keep it", "Your child's details", "Asking us to delete your details", "Cookies and analytics", "If this page changes"]],
    ["/terms", ["Using this site", "The classes", "Competitions", "Photos and names", "The student portal", "Who to ask"]],
  ] as const) {
    test.describe(path, () => {
      test("opens with the draft note, then its sections in order, plainly: no marker, a badge on the note", async ({ page }) => {
        await page.goto(path);
        await waitForReady(page);

        await expect(page.getByRole("note")).toContainText("Draft, under review: not legal advice");
        await expect(page.getByRole("note").locator("[data-placeholder-badge]")).toHaveCount(1);
        expect(await headings(page)).toEqual(expectedHeadings);
        await expect(page.locator("main .marker")).toHaveCount(0);
        // The note comes before the first section.
        expect(await topOf(page.getByRole("note"))).toBeLessThan(await topOf(page.locator("main section").first()));
      });

      test("reads in a narrow column, a line no wider than 75 characters", async ({ page }) => {
        await page.goto(path);
        await waitForReady(page);
        const widths = await page.locator(".legal-section p").evaluateAll((all) => all.map((p) => p.getBoundingClientRect().width / parseFloat(getComputedStyle(p).fontSize)));

        // Em is wider than the average character, so 75 characters fit well within 40 em.
        expect(Math.max(...widths)).toBeLessThanOrEqual(40);
      });

      test("fits the screen at 320px and at 200% text, and has no serious accessibility issue", async ({ page, isMobile }) => {
        await page.goto(path);
        await waitForReady(page);
        expect(await seriousAxeFindings(page)).toEqual([]);
        if (!isMobile) return;

        await page.setViewportSize({ width: 320, height: 640 });
        expect(await sidewaysSections(page), "at 320px").toEqual([]);
        await page.setViewportSize({ width: 375, height: 812 });
        await page.evaluate(() => (document.documentElement.style.fontSize = "200%"));
        await expect.poll(() => page.locator("h1").evaluate((h1) => parseFloat(getComputedStyle(h1).fontSize))).toBeGreaterThan(48);
        expect(await sidewaysSections(page), "at 200% text").toEqual([]);
        expect(await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth)).toBe(false);
      });
    });
  }

  test("the footer's last line links to both, here where they are drawn", async ({ page }) => {
    await page.goto("/about");
    await waitForReady(page);
    const legal = page.getByRole("contentinfo").getByRole("navigation", { name: "Legal" });

    await expect(legal.getByRole("link")).toHaveText(["Privacy", "Terms"]);
    await legal.getByRole("link", { name: "Privacy" }).click();
    await expect(page).toHaveURL(/\/privacy$/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("How we look after your details");
  });
});
