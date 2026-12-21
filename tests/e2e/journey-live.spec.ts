import type { Page } from "@playwright/test";
import { JOURNEY, JOURNEY_ID, reachedAnnouncement, STARS_ID } from "../../src/content/journey";
import { decodeSteps } from "../../src/lib/abacus/step-codec";
import { speakSum, writeAnswer } from "../../src/lib/abacus/sum";
import { REACH_LINE } from "../../src/lib/journey/progress";
import { abacusDrawingValue, recordConsoleProblems } from "./abacus-helpers";
import { expect, test } from "./fixtures";
import { CLS_LIMIT, countViewTransitions, layoutShifts, waitForReady } from "./helpers";
import { answerOnRods, LEVELS, LEVELS_WITH_ABACUS, restScrollY, scrollGradually, scrollNearJourney, scrollToRest, scrollToTopOf, startTheMotion } from "./journey-helpers";

/**
 * The live Journey (docs/PLAN.md, Phase 5b): the motion chunk JourneyLoader loads, and what it does
 * to the server's final Journey. Every level must end final, whatever the visitor does.
 */

/** #journey carries it once every level is set up (JourneyLive.tsx). */
const LIVE = `#${JOURNEY_ID}[data-live]`;
/**
 * A string only the motion chunk contains: the attribute JourneyLive.tsx sets. (star-burst.ts's class
 * is not one: the home sections' chunk has it too, for the flash game's stars.)
 */
const CHUNK_SIGNATURE = "data-live";
/** The longest a level's flourishes take (the spring settles in about 0.65s, the burst in under 1s). */
const SETTLE_MS = 1200;
/** Announcements wait this long after a level is reached (JourneyLive.tsx), plus a margin. */
const ANNOUNCE_MS = 900;
/** The scrub may be this far off, as a share of the level's height (docs/PLAN.md, 5b tests). */
const SCRUB_TOLERANCE = 0.02;
const LONG_TASK_MS = 50;
/** Images that never arrive hold the load event back for as long as a test runs. */
const IMAGES = /\.(png|jpe?g|webp|avif)(\?|$)|\/_next\/image/;

const waitForLive = (page: Page) => expect(page.locator(LIVE)).toBeAttached({ timeout: 10_000 });

const SCRIPTS = /\/_next\/static\/.*\.js$/;

/** Makes the motion chunk fail to load, as it would offline or across a deploy. */
async function failTheChunk(page: Page): Promise<void> {
  await page.route(SCRIPTS, async (route) => {
    const response = await route.fetch();
    const body = await response.text();
    if (body.includes(CHUNK_SIGNATURE)) await route.abort();
    else await route.fulfill({ response, body });
  });
}

/** URLs of the scripts fetched from now on that contain `signature`. */
function recordScriptsContaining(page: Page, signature: string): () => Promise<string[]> {
  const checks: Promise<string | null>[] = [];
  page.on("response", (response) => {
    if (!response.url().endsWith(".js")) return;
    checks.push(response.text().then((body) => (body.includes(signature) ? response.url() : null), () => null));
  });
  return async () => (await Promise.all(checks)).filter((url): url is string => url !== null);
}

interface LevelState {
  /** What the answer's veil shows: '"?"' (or a scramble frame) while veiled, "none" when the answer shows. */
  veil: string;
  badgeOpacity: number;
  badgeScale: number;
  spoken: string;
}

const levelState = (page: Page, id: string): Promise<LevelState> =>
  page.evaluate((target) => {
    const level = document.getElementById(target)!;
    const icon = level.querySelector(".journey-badge svg")!;
    const transform = getComputedStyle(icon).transform;
    return {
      veil: getComputedStyle(level.querySelector("[data-answer]")!, "::after").content,
      badgeOpacity: Number(getComputedStyle(icon).opacity),
      badgeScale: transform === "none" ? 1 : Math.round(new DOMMatrix(transform).a * 1000) / 1000,
      spoken: level.querySelector(".journey-sum .sr-only")!.textContent ?? "",
    };
  }, id);

/** Every level as the server rendered it: badge in place, answer shown, abacus at the answer. */
async function expectEveryLevelFinal(page: Page): Promise<void> {
  for (const level of LEVELS) {
    await expect.poll(() => levelState(page, level.slug), { message: level.name }).toMatchObject({ veil: "none", badgeOpacity: 1, badgeScale: 1 });
  }
  for (const level of LEVELS_WITH_ABACUS) {
    await expect.poll(() => abacusDrawingValue(page.locator(`#${level.slug} .journey-abacus svg`)), { message: level.name }).toBe(answerOnRods(level));
  }
}

/** Records what the live region says from now on, in window.said. */
async function recordAnnouncements(page: Page): Promise<() => Promise<string[]>> {
  const region = page.locator(`#${JOURNEY_ID} [aria-live="polite"]`);
  await expect(region).toBeAttached();
  await region.evaluate((element) => {
    const said: string[] = [];
    (window as unknown as { said: string[] }).said = said;
    new MutationObserver(() => {
      const text = element.textContent ?? "";
      if (text && text !== said.at(-1)) said.push(text);
    }).observe(element, { childList: true, subtree: true, characterData: true });
  });
  return () => page.evaluate(() => (window as unknown as { said: string[] }).said);
}

test.describe("loading the motion", () => {
  test("waits for load on a normal landing, then loads the chunk once the Journey is near", async ({ page }) => {
    const chunk = recordScriptsContaining(page, CHUNK_SIGNATURE);
    await page.goto("/");
    await waitForReady(page);
    await page.waitForTimeout(1000);
    expect(await chunk(), "the Journey is screens away: its motion has not started").toEqual([]);
    await scrollNearJourney(page);
    await waitForLive(page);
    const urls = await chunk();
    expect(urls, "one chunk holds the Journey's motion").toHaveLength(1);
    const { started, load } = await page.evaluate((url) => {
      const [navigation] = performance.getEntriesByType("navigation") as PerformanceNavigationTiming[];
      return { started: performance.getEntriesByName(url)[0].startTime, load: navigation.loadEventStart };
    }, urls[0]);
    expect(started, "the chunk was requested before load").toBeGreaterThanOrEqual(load);
  });

  test("does not load before load on a normal landing", async ({ page }) => {
    const chunk = recordScriptsContaining(page, CHUNK_SIGNATURE);
    await page.route(IMAGES, () => {});
    await page.goto("/", { waitUntil: "domcontentloaded" });
    await expect(page.locator("html")).toHaveAttribute("data-hydrated", "true");
    await page.waitForTimeout(1500);
    expect(await page.evaluate(() => document.readyState), "the load event was held back").not.toBe("complete");
    expect(await chunk()).toEqual([]);
  });

  test("loads at once on a landing inside the Journey, even while the page is still loading", async ({ page }) => {
    await page.route(IMAGES, () => {});
    await page.goto(`/#${LEVELS[2].slug}`, { waitUntil: "domcontentloaded" });
    await waitForLive(page);
    expect(await page.evaluate(() => document.readyState), "the load event was held back").not.toBe("complete");
  });

  test("arrives without a view transition, so a Tab pressed as it lands stays where it went", async ({ page }) => {
    // React restores focus to where it was when it started a commit that runs in a view transition:
    // a Tab pressed in that frame would go back to the stop before it. The chunk is held until the
    // page is ready, so its arrival is a commit of its own, as it is on any slower connection.
    const viewTransitions = await countViewTransitions(page);
    let release = () => {};
    const held = new Promise<void>((resolve) => {
      release = resolve;
    });
    let requested = () => {};
    const chunkRequested = new Promise<void>((resolve) => {
      requested = resolve;
    });
    await page.route(SCRIPTS, async (route) => {
      const response = await route.fetch();
      const body = await response.text();
      if (body.includes(CHUNK_SIGNATURE)) {
        requested();
        await held;
      }
      await route.fulfill({ response, body });
    });

    await page.goto("/");
    await waitForReady(page);
    await scrollNearJourney(page);
    await chunkRequested;
    await page.keyboard.press("Tab");
    await expect(page.getByRole("link", { name: "Skip to content" })).toBeFocused();
    const before = await viewTransitions();

    release();
    await page.keyboard.press("Tab");
    // A view transition would start with the chunk's commit, before the chunk marks #journey live.
    await waitForLive(page);
    expect(await viewTransitions(), "view transitions started by the chunk's arrival").toBe(before);
    // Where a frame was given back, the Tab would land on "Skip to content" again.
    await expect(page.getByRole("banner").getByRole("link").first()).toBeFocused();
  });

  test("never loads with reduced motion", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    const chunk = recordScriptsContaining(page, CHUNK_SIGNATURE);
    await page.goto(`/#${STARS_ID}`);
    await waitForReady(page);
    await scrollToTopOf(page, JOURNEY_ID);
    await page.waitForTimeout(1500);
    expect(await chunk()).toEqual([]);
    await expect(page.locator(`#${JOURNEY_ID} [aria-live]`)).toHaveCount(0);
    await expectEveryLevelFinal(page);
  });

  test.describe("with JavaScript turned off", () => {
    test.use({ javaScriptEnabled: false });

    test("never loads", async ({ page }) => {
      await page.goto("/");
      await expect(page.locator(`#${JOURNEY_ID} [aria-live]`)).toHaveCount(0);
    });
  });
});

test.describe("starting the motion", () => {
  for (const target of [JOURNEY_ID, LEVELS[2].slug, STARS_ID]) {
    test(`moves nothing on /#${target} (CLS < ${CLS_LIMIT})`, async ({ page }) => {
      await page.goto(`/#${target}`);
      await waitForReady(page);
      await waitForLive(page);
      await page.waitForTimeout(500);
      const { total, shifts } = await layoutShifts(page);
      expect(total, shifts.join("\n")).toBeLessThan(CLS_LIMIT);
    });
  }

  test("leaves #stars where it is without the chunk", async ({ page }) => {
    const starsTop = () => page.evaluate((id) => document.getElementById(id)!.getBoundingClientRect().top + window.scrollY, STARS_ID);
    await failTheChunk(page);
    await page.goto("/");
    await waitForReady(page);
    await scrollNearJourney(page);
    await page.waitForTimeout(1000);
    const without = await starsTop();
    await page.unroute(SCRIPTS);
    await page.goto("/");
    await waitForReady(page);
    await startTheMotion(page);
    expect(Math.abs((await starsTop()) - without)).toBeLessThan(1);
  });

  test("a chunk that fails to load leaves the page whole and every level final, its gold line too", async ({ page }) => {
    await failTheChunk(page);
    await page.goto("/");
    await waitForReady(page);
    await scrollNearJourney(page);
    await expect(page.locator(`#${JOURNEY_ID}[data-static]`)).toBeAttached({ timeout: 5000 });
    await expect(page.getByRole("heading", { level: 2, name: JOURNEY.heading })).toBeAttached();
    await expect(page.locator(LIVE)).toHaveCount(0);
    await expectEveryLevelFinal(page);
    // The line's start pose (below 1024px) gives way: no piece of it is slid away or shrunk.
    const transforms = await page.locator(".journey-badge").evaluateAll((badges) =>
      badges.flatMap((badge) => [getComputedStyle(badge, "::before").transform, getComputedStyle(badge, "::after").transform]),
    );
    expect(transforms.filter((transform) => transform !== "none")).toEqual([]);
  });

  test("forced colours (Windows contrast themes) show each answer as it is, never veiled", async ({ page }) => {
    await page.emulateMedia({ forcedColors: "active" });
    await page.goto("/");
    await waitForReady(page);
    await startTheMotion(page);
    const unreached = LEVELS.at(-2)!;
    const answer = page.locator(`#${unreached.slug} [data-answer]`);
    await expect(answer).toHaveText(writeAnswer(unreached.sum));
    const painted = await answer.evaluate((element) => {
      const style = getComputedStyle(element);
      return { veil: getComputedStyle(element, "::after").content, inked: style.webkitTextFillColor === style.color };
    });
    expect(painted).toEqual({ veil: "none", inked: true });
  });

  test("arms only what is below the screen: what is in view or above stays final", async ({ page }) => {
    const landing = LEVELS[2];
    await page.goto(`/#${landing.slug}`);
    await waitForReady(page);
    await waitForLive(page);
    for (const level of LEVELS.slice(0, 3)) {
      expect(await levelState(page, level.slug), `${level.name}, at or above the landing`).toMatchObject({ veil: "none", badgeOpacity: 1, badgeScale: 1 });
    }
    const landed = page.locator(`#${landing.slug} .journey-abacus svg`);
    expect(await abacusDrawingValue(landed)).toBe(answerOnRods(landing));
    for (const level of LEVELS.slice(4)) {
      const state = await levelState(page, level.slug);
      expect(state.veil, `${level.name}'s answer waits`).toBe('"?"');
      expect(state.badgeScale, `${level.name}'s badge waits`).toBeLessThan(1);
    }
  });
});

test.describe("a level on a tablet (768–1023px), as the visitor scrolls to its rest", () => {
  test.skip(({ isMobile }) => !isMobile, "Touch tablets, emulated on the phone project");

  for (const screen of [
    { width: 768, height: 1024 },
    { width: 820, height: 1180 },
    { width: 1023, height: 768 },
  ]) {
    test(`is reached, with its line drawn through the badge, by the time it rests, at ${screen.width}×${screen.height}`, async ({ page }) => {
      test.setTimeout(60_000);
      await page.setViewportSize(screen);
      await page.goto("/");
      await waitForReady(page);
      await startTheMotion(page);
      for (const level of LEVELS) {
        await scrollGradually(page, await restScrollY(page, level.slug), 36);
        await expect.poll(() => levelState(page, level.slug), { message: level.name }).toMatchObject({ veil: "none", badgeOpacity: 1, badgeScale: 1 });
        const line = await page.evaluate((id) => {
          const badge = document.querySelector(`#${id} .journey-badge`)!;
          const matrix = (transform: string) => new DOMMatrix(transform === "none" ? "" : transform);
          const below = getComputedStyle(badge, "::after");
          return {
            above: Math.abs(matrix(getComputedStyle(badge, "::before").transform).m42),
            below: below.content === "none" ? 1 : matrix(below.transform).d,
          };
        }, level.slug);
        expect(line.above, `${level.name}: the line comes down to its badge`).toBeLessThan(0.5);
        expect(line.below, `${level.name}: the line goes on below its badge`).toBeGreaterThan(0);
      }
    });
  }
});

test.describe("a level, as the visitor scrolls to it", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/");
    await waitForReady(page);
    await startTheMotion(page);
  });

  test("hides the answer as ? until the level rests, then shows it, while the spoken sum never changes", async ({ page }) => {
    const level = LEVELS[1];
    const spoken = `The sum: ${speakSum(level.sum)}`;
    expect(await levelState(page, level.slug)).toMatchObject({ veil: '"?"', spoken });

    const rest = await restScrollY(page, level.slug);
    await scrollGradually(page, rest - 40);
    expect((await levelState(page, level.slug)).veil, "just before the level rests").toBe('"?"');

    await scrollGradually(page, rest);
    await expect.poll(async () => (await levelState(page, level.slug)).veil, { timeout: 2000 }).toBe("none");
    await expect(page.locator(`#${level.slug} [data-answer]`)).toHaveText(writeAnswer(level.sum));
    expect((await levelState(page, level.slug)).spoken).toBe(spoken);
  });

  test("steps the abacus through the sum with the scroll, and lands on the answer as the level rests", async ({ page }) => {
    const level = LEVELS[2];
    const abacus = page.locator(`#${level.slug} .journey-abacus`);
    const { start, steps } = decodeSteps((await abacus.getAttribute("data-steps"))!, 5);
    const states = [start, ...steps.map((step) => step.digits)].map(Number);
    const range = await page.evaluate((id) => {
      const element = document.getElementById(id)!;
      const work = element.querySelector(".journey-work")!;
      return {
        from: work.getBoundingClientRect().top + window.scrollY - window.innerHeight,
        to: element.getBoundingClientRect().bottom + window.scrollY - window.innerHeight,
      };
    }, level.slug);

    for (let state = 0; state < states.length - 1; state += 1) {
      const progress = (state + 0.5) / (states.length - 1);
      await scrollGradually(page, Math.round(range.from + progress * (range.to - range.from)));
      await expect.poll(() => abacusDrawingValue(abacus.locator("svg")), { message: `step ${state}` }).toBe(states[state]);
    }
    await scrollGradually(page, Math.round(range.to));
    await expect.poll(() => abacusDrawingValue(abacus.locator("svg"))).toBe(answerOnRods(level));
  });

  test("pops the badge with a star burst and bouncing letters as it is reached", async ({ page }) => {
    const level = LEVELS[1];
    expect(await levelState(page, level.slug)).toMatchObject({ badgeOpacity: 0.35, badgeScale: 0.55 });

    const reachY = await page.evaluate(
      ({ id, line }) => {
        const badge = document.getElementById(id)!.querySelector(".journey-badge")!.getBoundingClientRect();
        return Math.round(window.scrollY + (badge.top + badge.bottom) / 2 - window.innerHeight * line + 24);
      },
      { id: level.slug, line: REACH_LINE },
    );
    await scrollGradually(page, reachY);
    const during = await page.evaluate(async (id) => {
      const element = document.getElementById(id)!;
      const stars = element.querySelectorAll(".journey-burst").length;
      const red = element.querySelectorAll(".journey-burst.fill-red").length;
      const moved = (transform: string) => transform !== "none" && !new DOMMatrix(transform).isIdentity;
      const letters = [...element.querySelectorAll("[data-letter]")];
      // The bounce is a Web Animation, which starts on the frame after the reach: a few frames' grace.
      let lettersMoving = false;
      for (let frame = 0; frame < 6 && !lettersMoving; frame += 1) {
        await new Promise((resolve) => requestAnimationFrame(resolve));
        lettersMoving = letters.some((letter) => moved(getComputedStyle(letter).transform));
      }
      return { stars, red, lettersMoving };
    }, level.slug);
    expect(during.stars).toBeGreaterThan(0);
    expect(during.red).toBe(1);
    expect(during.lettersMoving).toBe(true);

    await page.waitForTimeout(SETTLE_MS);
    expect(await levelState(page, level.slug)).toMatchObject({ badgeOpacity: 1, badgeScale: 1 });
    expect(await page.locator(`#${level.slug} .journey-burst`).count(), "the stars are gone").toBe(0);
  });

  test("announces each level once, politely, as the visitor reaches it", async ({ page }) => {
    test.setTimeout(90_000);
    const said = await recordAnnouncements(page);
    for (const level of LEVELS) {
      await scrollGradually(page, await restScrollY(page, level.slug));
      await page.waitForTimeout(ANNOUNCE_MS);
    }
    // Back to the top and down again: nothing is said twice.
    await scrollToTopOf(page, JOURNEY_ID);
    await page.waitForTimeout(300);
    for (const level of LEVELS) {
      await scrollGradually(page, await restScrollY(page, level.slug), 36);
      await page.waitForTimeout(ANNOUNCE_MS);
    }
    expect(await said()).toEqual(LEVELS.map((level, index) => reachedAnnouncement(index + 1, level.name)));
  });
});

test.describe("the gold line on phones and tablets", () => {
  test.skip(({ isMobile }) => !isMobile, "From 1024px the line stays whole, and the scene panel's path draws instead (journey-desktop.spec.ts)");

  test(`draws itself with the scroll, to within ${SCRUB_TOLERANCE * 100}% at 25, 50 and 75%`, async ({ page }) => {
    await page.goto("/");
    await waitForReady(page);
    await startTheMotion(page);
    const level = LEVELS[3];
    const top = await page.evaluate((id) => document.getElementById(id)!.getBoundingClientRect().top + window.scrollY, level.slug);

    for (const progress of [0.25, 0.5, 0.75]) {
      const height = await page.evaluate((id) => document.getElementById(id)!.getBoundingClientRect().height, level.slug);
      await scrollGradually(page, Math.round(top - page.viewportSize()!.height * REACH_LINE + progress * height));
      await expect
        .poll(
          () =>
            page.evaluate(
              ({ id, line }) => {
                const element = document.getElementById(id)!;
                const badge = element.querySelector<HTMLElement>(".journey-badge")!;
                const box = element.getBoundingClientRect();
                const badgeBox = badge.getBoundingClientRect();
                const [badgeTop, badgeBottom] = [badgeBox.top - box.top, badgeBox.bottom - box.top];
                const matrix = (transform: string) => new DOMMatrix(transform === "none" ? "" : transform);
                const slide = matrix(getComputedStyle(badge, "::before").transform).m42;
                const grow = matrix(getComputedStyle(badge, "::after").transform).d;
                const below = grow * Number.parseFloat(getComputedStyle(badge, "::after").height);
                const drawnTo = below > 0.5 ? badgeBottom + below : badgeTop + slide;
                // The line waits behind the badge while the tip passes it.
                const tip = window.innerHeight * line - box.top;
                const expected = tip < badgeTop ? tip : tip <= badgeBottom ? badgeTop : tip;
                return Math.abs(drawnTo - expected) / box.height;
              },
              { id: level.slug, line: REACH_LINE },
            ),
          { message: `at ${progress * 100}%` },
        )
        .toBeLessThanOrEqual(SCRUB_TOLERANCE);
    }
  });
});

test.describe("scrolling stays the visitor's", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/");
    await waitForReady(page);
    await startTheMotion(page);
  });

  test("a scroll lands where it was sent and stays there: nothing pins or snaps", async ({ page }) => {
    for (const level of [LEVELS[1], LEVELS[4], LEVELS[7]]) {
      const target = (await restScrollY(page, level.slug)) - 123;
      await page.evaluate((y) => window.scrollTo(0, y), target);
      await page.waitForTimeout(600);
      expect(await page.evaluate(() => Math.round(window.scrollY)), level.name).toBe(target);
    }
  });

  test("the night toggle's jump through all eight levels leaves each one final, and says only where it lands", async ({ page }) => {
    const said = await recordAnnouncements(page);
    await page.getByRole("button", { name: "Jump to the night sky" }).click();
    await expect
      .poll(() => page.evaluate((id) => Math.abs(document.getElementById(id)!.getBoundingClientRect().top), STARS_ID), { timeout: 5000 })
      .toBeLessThan(1);
    await page.waitForTimeout(ANNOUNCE_MS);
    await expectEveryLevelFinal(page);
    expect(await said()).toEqual([reachedAnnouncement(LEVELS.length, LEVELS.at(-1)!.name)]);
  });
});

test("reduced motion switched on mid-visit leaves every level final", async ({ page }) => {
  await page.goto("/");
  await waitForReady(page);
  await startTheMotion(page);
  await scrollToTopOf(page, JOURNEY_ID);
  expect((await levelState(page, LEVELS[3].slug)).veil, "a level below waits, before the switch").toBe('"?"');

  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(page.locator(LIVE)).toHaveCount(0);
  await expectEveryLevelFinal(page);
  const leftovers = await page.evaluate((id) => {
    const journey = document.getElementById(id)!;
    return {
      lines: [...journey.querySelectorAll<HTMLElement>(".journey-badge")].filter((badge) => badge.style.length > 0).length,
      // Every badge icon, reached or waiting, gets its GSAP state when the level is set up.
      icons: [...journey.querySelectorAll(".journey-badge")].filter((badge) => (badge.querySelector("svg")?.style.length ?? 0) > 0).length,
      stars: journey.querySelectorAll(".journey-burst").length,
      glide: journey.style.getPropertyValue("--bead-glide"),
      // From 1024px: the pinned scene, and the rail's marks.
      scene: journey.hasAttribute("data-scene"),
      rail: journey.querySelectorAll(".journey-rail [aria-current], .journey-rail [data-passed]").length,
      pinned: [...journey.querySelectorAll("*")].filter((element) => getComputedStyle(element).position === "sticky").length,
    };
  }, JOURNEY_ID);
  expect(leftovers).toEqual({ lines: 0, icons: 0, stars: 0, glide: "", scene: false, rail: 0, pinned: 0 });
});

test("solves every level for a visitor who jumps straight to it", async ({ page }) => {
  await page.goto("/");
  await waitForReady(page);
  await startTheMotion(page);
  for (const level of LEVELS) await scrollToRest(page, level.slug);
  await page.waitForTimeout(SETTLE_MS);
  await expectEveryLevelFinal(page);
});

/**
 * A scroll through the whole Journey and back, with the long tasks (over 50ms) it caused. The suite
 * runs several browsers at once, and one that loses the CPU for a moment shows a long task that is
 * not the page's; a cost of the page's own shows on every pass, so a test takes the cleanest of two.
 */
async function longTasksWhileScrolling(page: Page): Promise<number[]> {
  await page.evaluate(() => {
    const tasks: number[] = [];
    (window as unknown as { longTasks: number[] }).longTasks = tasks;
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) tasks.push(Math.round(entry.duration));
    }).observe({ type: "longtask" });
  });
  await scrollGradually(page, await restScrollY(page, STARS_ID), 36);
  await page.waitForTimeout(SETTLE_MS);
  await scrollGradually(page, 0, 36);
  await page.waitForTimeout(SETTLE_MS);
  const tasks = await page.evaluate(() => (window as unknown as { longTasks: number[] }).longTasks);
  return tasks.filter((duration) => duration > LONG_TASK_MS);
}

test("scrolls the whole Journey and back with a clean console and no long tasks", async ({ page }, testInfo) => {
  test.setTimeout(90_000);
  const problems = recordConsoleProblems(page);
  await page.goto("/");
  await waitForReady(page);
  await startTheMotion(page);
  await page.waitForTimeout(500);

  const passes = [await longTasksWhileScrolling(page)];
  if (passes[0].length > 0) passes.push(await longTasksWhileScrolling(page));
  testInfo.annotations.push({ type: "long tasks per pass (ms)", description: JSON.stringify(passes) });
  expect(passes.at(-1), "long tasks while scrolling (ms), on every pass").toEqual([]);
  expect(problems).toEqual([]);
});
