import type { Page } from "@playwright/test";
import { FLASH_GAME } from "../../src/content/flash-game";
import { formatSum } from "../../src/lib/flash/answer";
import { FLASH_LEVELS, sumOf, type FlashLevel } from "../../src/lib/flash/rounds";
import { FLASH_FLOOR_MS, onsetInterval, READY_MS, SHOW_SHARE } from "../../src/lib/flash/schedule";
import { recordConsoleProblems } from "./abacus-helpers";
import { seriousAxeFindings } from "./axe";
import { expect, test } from "./fixtures";
import {
  answer,
  answerField,
  button,
  card,
  digit,
  GAME_TIMEOUT,
  game,
  isNumber,
  levelRadio,
  message,
  onsetsOf,
  openGame,
  playThrough,
  recording,
  ROUND_TIMEOUT,
  stage,
  startRound,
  type Beat,
} from "./flash-helpers";
import { CLS_LIMIT, layoutShifts, waitForFonts, waitForReady } from "./helpers";

/**
 * The Flash Anzan game in "Why abacus" (docs/PLAN.md Phase 6, 6b), on the production build, per
 * viewport (project). The HomeLive chunk swaps it in for the sample round without moving anything.
 * Numbers flash no faster than the floor allows, each followed by a blank: a MutationObserver in the
 * page times every beat. Every path through a round ends kindly, with focus and speech where they
 * belong; reduced motion piles the numbers up instead; without JavaScript the sample is the card.
 */

const [WARM_UP, QUICK, LIGHTNING] = FLASH_LEVELS;

/** Timers never fire early, but the page's clock is coarse and an observer hears of a change a moment late. */
const CLOCK_SLACK_MS = 2;
/** WCAG 2.3.1: no more than three flashes in any one second. */
const MOST_ONSETS_PER_SECOND = 3;
const ONE_SECOND_MS = 1000;
/** Chrome reports tasks over 50ms as long. */
const LONG_TASK_MS = 50;
/** Long enough for the scramble (0.6 s) and the last star (up to 1 s) to finish. */
const CELEBRATION_MS = 1200;
/** A phone screen with its keyboard open. */
const KEYBOARD_OPEN_HEIGHT = 420;

/** Lightning's largest total and its sum (two-digit numbers, never the same twice running). */
const LONGEST_NUMBERS = [99, 98, 99, 98, 99];

const stageHeight = (page: Page) => stage(page).evaluate((element) => element.getBoundingClientRect().height);

/** Onsets an interval apart, never nearer than the floor, and never more than three in a second. */
function expectOnsetsApart(onsets: readonly Beat[], interval: number): void {
  const gaps = onsets.slice(1).map((onset, index) => Math.round(onset.at - onsets[index].at));
  for (const gap of gaps) {
    expect(gap, `onsets ${gaps.join(", ")} ms apart`).toBeGreaterThanOrEqual(FLASH_FLOOR_MS);
    expect(gap, `onsets ${gaps.join(", ")} ms apart, every ${interval} ms`).toBeGreaterThanOrEqual(interval - CLOCK_SLACK_MS);
  }
  for (const onset of onsets) {
    const inOneSecond = onsets.filter(({ at }) => at >= onset.at && at - onset.at < ONE_SECOND_MS);
    expect(inOneSecond.length, "onsets in one second").toBeLessThanOrEqual(MOST_ONSETS_PER_SECOND);
  }
}

/**
 * A round as the plan times it: Ready… for 600 ms; each number for 75% of its interval, then a blank,
 * spoken as it shows; then the question. Under reduced motion the numbers pile up as tiles at the
 * same pace instead, and nothing is taken away.
 */
function expectFlashRate(beats: readonly Beat[], level: FlashLevel, { slower = false, piled = false } = {}): void {
  const interval = onsetInterval(level.intervalMs, slower);
  const start = beats.findIndex(({ spoken }) => spoken === FLASH_GAME.readySpoken);
  expect(start, "the round opens with Ready…").toBeGreaterThanOrEqual(0);
  const round = beats.slice(start);
  expect(round[0].shown).toBe(FLASH_GAME.ready);
  const onsets = onsetsOf(round);
  expect(onsets).toHaveLength(level.count);
  expect(onsets[0].at - round[0].at, "Ready… holds").toBeGreaterThanOrEqual(READY_MS - CLOCK_SLACK_MS);
  for (const onset of onsets) expect(isNumber(onset.spoken), `"${onset.spoken}" is a number, spoken as it shows`).toBe(true);
  expectOnsetsApart(onsets, interval);

  const ask = round.at(-1)!;
  expect(ask.spoken).toBe(FLASH_GAME.typeTotal);
  expect(ask.at - onsets.at(-1)!.at, "the last number has its whole interval").toBeGreaterThanOrEqual(interval - CLOCK_SLACK_MS);
  if (piled) {
    expect(round.slice(1).map(({ shown }) => shown), "no number flashes in the display").toEqual(round.slice(1).map(() => ""));
    const tiles = round.map(({ tiles }) => tiles);
    expect(tiles, "tiles are only ever added").toEqual(tiles.toSorted((a, b) => a - b));
    expect(ask.tiles).toBe(level.count);
    return;
  }
  expect(onsets.map(({ spoken }) => spoken), "the digit shows what is spoken").toEqual(onsets.map(({ shown }) => shown));
  const shownMs = Math.round(interval * SHOW_SHARE);
  for (const onset of onsets) {
    const next = round[round.indexOf(onset) + 1];
    expect(next.shown, `a blank after ${onset.shown}`).toBe("");
    expect(next.at - onset.at, `${onset.shown} shows for 75% of its interval`).toBeGreaterThanOrEqual(shownMs - CLOCK_SLACK_MS);
  }
  expect(ask.shown).toBe("?");
}

test.describe("the Flash Anzan game", () => {
  for (const [level, slower] of [[WARM_UP, false], [QUICK, false], [LIGHTNING, false], [WARM_UP, true]] as const) {
    test(`flashes ${level.id}${slower ? " at the slower pace" : ""} no faster than the floor, a blank after every number`, async ({ page }) => {
      await openGame(page);
      await startRound(page, level, { slower });
      await playThrough(page);
      expectFlashRate((await recording(page)).beats, level, { slower });
    });
  }

  test("decodes a right total with a star burst, and puts focus on the result", async ({ page }) => {
    const problems = recordConsoleProblems(page);
    await openGame(page);
    const height = await stageHeight(page);
    await startRound(page, WARM_UP);
    await expect(button(page, FLASH_GAME.stop), "Stop has focus while the numbers flash").toBeFocused();
    const numbers = await playThrough(page);
    expect(await stageHeight(page), "nothing moves while a round plays").toBe(height);

    const total = sumOf(numbers);
    await answer(page, total);
    await expect(card(page).locator(".flash-result"), "the result has focus, so it is read out").toBeFocused();
    await expect(message(page)).toHaveText(FLASH_GAME.right(String(total)));
    await expect(card(page).locator(".flash-sum")).toBeEmpty();
    await expect(digit(page), "the scramble settles on the total").toHaveText(String(total));
    await expect.poll(async () => (await recording(page)).stars, { message: "stars burst from the display" }).toBeGreaterThan(0);
    await expect(button(page, FLASH_GAME.nextLevel)).toBeVisible();
    await expect(button(page, FLASH_GAME.playAgain)).toBeVisible();
    expect(await stageHeight(page), "the result moves nothing").toBe(height);
    await page.waitForTimeout(CELEBRATION_MS);
    expect(await card(page).locator(".journey-burst").count(), "every star has gone").toBe(0);
    expect(problems).toEqual([]);
  });

  test("answers a wrong total kindly, with the whole sum, and goes on to the next level", async ({ page }) => {
    await openGame(page);
    await startRound(page, WARM_UP);
    const numbers = await playThrough(page);
    const total = sumOf(numbers);
    await answer(page, total + 1);

    await expect(card(page).locator(".flash-result")).toBeFocused();
    await expect(message(page)).toHaveText(FLASH_GAME.wrong(String(total)));
    await expect(card(page).locator(".flash-sum")).toHaveText(formatSum(numbers));
    await expect(digit(page), "the display shows the real total").toHaveText(String(total));
    expect((await recording(page)).stars, "no stars for a miss").toBe(0);
    await expect(button(page, FLASH_GAME.tryAgain)).toBeVisible();

    await button(page, FLASH_GAME.nextLevel).click();
    await expect(levelRadio(page, QUICK), "the next speed is picked").toBeChecked();
    await expect(button(page, FLASH_GAME.stop)).toBeFocused();
    await expect(card(page).locator(".flash-dots i")).toHaveCount(QUICK.count);
  });

  test("tries the same speed again after a miss", async ({ page }) => {
    await openGame(page);
    await startRound(page, QUICK);
    await playThrough(page);
    await answer(page, 0);
    await button(page, FLASH_GAME.tryAgain).click();
    await expect(button(page, FLASH_GAME.stop)).toBeFocused();
    await expect(card(page).locator(".flash-dots i")).toHaveCount(QUICK.count);
    await expect(levelRadio(page, QUICK)).toBeChecked();
  });

  test("Stop and Escape end a round at once, back at Start", async ({ page }) => {
    await openGame(page);
    const start = button(page, FLASH_GAME.start);
    for (const end of ["Stop", "Escape"] as const) {
      await startRound(page, QUICK);
      await expect(digit(page)).toHaveText(/^\d$/, { timeout: ROUND_TIMEOUT });
      if (end === "Stop") await button(page, FLASH_GAME.stop).click();
      else await page.keyboard.press("Escape");
      await expect(start, `${end} goes back to Start`).toBeFocused();
      await expect(game(page)).toHaveAttribute("data-state", "settings");
      const beats = (await recording(page)).beats.length;
      await page.waitForTimeout(QUICK.intervalMs * 2);
      expect((await recording(page)).beats.length, `no beat after ${end}`).toBe(beats);
    }
  });

  test("a held Enter starts a round and leaves it running", async ({ page }) => {
    await openGame(page);
    await button(page, FLASH_GAME.start).focus();
    await page.keyboard.down("Enter");
    await expect(button(page, FLASH_GAME.stop), "Start moved focus on to Stop").toBeFocused();
    // Each further keydown is a repeat, as a key held down sends.
    for (let repeat = 0; repeat < 3; repeat += 1) await page.keyboard.down("Enter");
    await page.keyboard.up("Enter");
    await expect(game(page), "Stop was not pressed by the repeats").toHaveAttribute("data-state", "flash");
  });

  test("takes its time over the answer: hints for an empty or wordy one, never a timer", async ({ page }) => {
    await openGame(page);
    await startRound(page, WARM_UP);
    const numbers = await playThrough(page);
    const field = answerField(page);
    await expect(field).toHaveAttribute("inputmode", "numeric");
    await expect(field).toHaveAttribute("enterkeyhint", "done");

    await field.press("Enter");
    await expect(field).toHaveAccessibleDescription(FLASH_GAME.emptyHint);
    await expect(field).toHaveAttribute("aria-invalid", "true");
    await answer(page, "twenty");
    await expect(field).toHaveAccessibleDescription(FLASH_GAME.invalidHint);
    await expect(field).toBeFocused();
    await field.pressSequentially("1");
    await expect(field).not.toHaveAttribute("aria-invalid");

    // A long wait changes nothing: the question stays until it is answered.
    await page.waitForTimeout(3000);
    await expect(game(page)).toHaveAttribute("data-state", "answer");
    await answer(page, ` ${sumOf(numbers)} `);
    await expect(message(page)).toHaveText(FLASH_GAME.right(String(sumOf(numbers))));
  });

  test("speaks each number for screen readers, which never hear the big digit", async ({ page }) => {
    await openGame(page);
    await expect(card(page).locator(".flash-display")).toHaveAttribute("aria-hidden", "true");
    const live = card(page).locator("[aria-live]");
    await expect(live).toHaveAttribute("aria-live", "polite");
    await expect(card(page).getByRole("switch", { name: FLASH_GAME.slower }), "the hint where the pace is chosen").toHaveAccessibleDescription(FLASH_GAME.slowerHint);
    await expect(card(page).getByRole("group", { name: FLASH_GAME.levelsLegend }).getByRole("radio")).toHaveCount(FLASH_LEVELS.length);

    await startRound(page, QUICK);
    const numbers = await playThrough(page);
    const spoken = (await recording(page)).beats.map((beat) => beat.spoken).filter((text, index, all) => text !== "" && text !== all[index - 1]);
    expect(spoken).toEqual([FLASH_GAME.readySpoken, ...numbers.map(String), FLASH_GAME.typeTotal]);
  });

  test("has no serious accessibility finding before, during and after a round", async ({ page }) => {
    await openGame(page);
    const scope = ['[data-home-live="flash"]'];
    expect(await seriousAxeFindings(page, scope), "choosing a speed").toEqual([]);
    await startRound(page, WARM_UP, { slower: true });
    expect(await seriousAxeFindings(page, scope), "mid-round").toEqual([]);
    const numbers = await playThrough(page);
    expect(await seriousAxeFindings(page, scope), "asking for the total").toEqual([]);
    await answer(page, sumOf(numbers) + 1);
    expect(await seriousAxeFindings(page, scope), "a missed total").toEqual([]);
  });

  test("swaps the game in without a shift, landing on /#why-abacus", async ({ page }) => {
    await page.goto("/#why-abacus");
    await waitForReady(page);
    await expect(stage(page)).toHaveAttribute("data-ready", "", { timeout: GAME_TIMEOUT });
    await page.waitForTimeout(500);
    const { total, shifts } = await layoutShifts(page);
    expect(total, shifts.join("\n")).toBeLessThan(CLS_LIMIT);
  });

  /** Widths per project: the narrowest phones, where the speeds and the buttons wrap, and on up. */
  const FIT_WIDTHS: Record<string, readonly number[]> = {
    "phone-375": [320, 360, 375, 390, 414],
    "tablet-1024": [600, 768, 1024],
    "desktop-1440": [1280, 1440, 1920],
  };

  test("keeps the game's height from the first paint, with the longest a round can show", async ({ page }, testInfo) => {
    test.setTimeout(90_000);
    const height = page.viewportSize()!.height;
    for (const width of FIT_WIDTHS[testInfo.project.name] ?? [page.viewportSize()!.width]) {
      await page.setViewportSize({ width, height });
      await openGame(page);
      const kept = await stage(page).evaluate((element) => Number.parseFloat(getComputedStyle(element).minHeight));
      expect(await stageHeight(page), `${width}px: the game fits the height kept for it`).toBeCloseTo(kept, 0);
      expect(await showTheLongestRound(page), `${width}px: and so does the longest result`).toBeCloseTo(kept, 0);
      expect(await textOutside(page), `${width}px: text inside its pill, its tile and the card`).toEqual([]);
    }
  });

  test("stays on the screen at twice the text size, with the longest a round can show", async ({ page }) => {
    await openGame(page);
    await page.addStyleTag({ content: "html { font-size: 200%; }" });
    await showTheLongestRound(page);
    // Inside the section's content box, not only on screen: a card pushed into the padding ends on screen too.
    const { right, contentRight } = await card(page).evaluate((element) => {
      const section = element.closest("section > div")!;
      return { right: element.getBoundingClientRect().right, contentRight: section.getBoundingClientRect().right - Number.parseFloat(getComputedStyle(section).paddingRight) };
    });
    expect(right, "the card stays inside the section's content box").toBeLessThanOrEqual(contentRight + 0.5);
    expect(contentRight, "which ends on screen").toBeLessThanOrEqual(page.viewportSize()!.width + 0.5);
    expect(await textOutside(page), "text inside its pill, its tile and the card").toEqual([]);
  });

  test("plays a Lightning round and its star burst with the CPU 4× slower and no long task", async ({ page }, testInfo) => {
    test.setTimeout(90_000);
    await openGame(page);
    const cdp = await page.context().newCDPSession(page);
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
    // A test that loses the CPU to the others running beside it shows a long task that is not the page's: the cleaner of two passes counts.
    const passes = [await longTasksWhilePlaying(page)];
    if (passes[0].length > 0) passes.push(await longTasksWhilePlaying(page));
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: 1 });
    testInfo.annotations.push({ type: "long tasks per pass at 4× CPU (ms)", description: JSON.stringify(passes) });
    expect(passes.at(-1), "long tasks while playing at 4× CPU (ms)").toEqual([]);
  });

  test("keeps the answer field above a phone's keyboard", async ({ page, isMobile }) => {
    test.skip(!isMobile, "A phone's keyboard");
    await openGame(page);
    await startRound(page, WARM_UP);
    await playThrough(page);
    const form = card(page).locator(".flash-answer");
    // The field near the foot of the screen, where the keyboard will cover it.
    const { height, width } = page.viewportSize()!;
    await expect
      .poll(() =>
        form.evaluate((element, foot) => {
          const offset = element.getBoundingClientRect().bottom - foot;
          if (Math.abs(offset) < 1) return true;
          window.scrollTo(0, window.scrollY + offset);
          return false;
        }, height - 40),
      )
      .toBe(true);
    await page.setViewportSize({ width, height: KEYBOARD_OPEN_HEIGHT });
    await expect.poll(() => form.evaluate((element) => element.getBoundingClientRect().bottom), { message: "the field is above the keyboard" }).toBeLessThanOrEqual(KEYBOARD_OPEN_HEIGHT);
    await expect(answerField(page)).toBeFocused();
  });

  test.describe("with forced colours (Windows high contrast)", () => {
    test.use({ forcedColors: "active" });

    test("draws the picked speed, the focus ring, the switch, the dots and the display's edge in system colours", async ({ page }) => {
      await openGame(page);
      const canvasText = await page.evaluate(() => {
        const probe = document.createElement("i");
        probe.style.color = "CanvasText";
        document.body.append(probe);
        const color = getComputedStyle(probe).color;
        probe.remove();
        return color;
      });
      const pace = card(page).getByRole("switch", { name: FLASH_GAME.slower });
      // By keyboard, so the ring shows: from the switch back to the picked speed.
      await pace.focus();
      await page.keyboard.press("Shift+Tab");
      await expect(levelRadio(page, WARM_UP)).toBeFocused();
      const picked = await card(page)
        .locator(".flash-level")
        .first()
        .evaluate((element) => {
          const style = getComputedStyle(element);
          return { fill: style.backgroundColor, words: style.color, ring: style.outlineColor, ringStyle: style.outlineStyle };
        });
      expect(picked.fill, "the picked speed is filled").not.toBe(picked.words);
      expect(picked.ringStyle).toBe("solid");
      expect(picked.ring, "its focus ring in CanvasText, not the navy kept from forced colours").toBe(canvasText);

      await page.keyboard.press("Tab");
      await page.keyboard.press("Space");
      await expect(pace).toBeChecked();
      expect(await pace.evaluate((element) => getComputedStyle(element).outlineColor), "the switch's ring when on").toBe(canvasText);

      await startRound(page, WARM_UP);
      const display = await card(page)
        .locator(".flash-display")
        .evaluate((element) => ({ style: getComputedStyle(element).outlineStyle, color: getComputedStyle(element).outlineColor }));
      expect(display.style, "the display's edge is drawn").toBe("solid");
      expect(display.color, "in a colour forced colours chose").not.toBe("rgba(0, 0, 0, 0)");
      expect(await card(page).locator(".flash-dots i").first().evaluate((element) => getComputedStyle(element).borderTopColor), "the dots").toBe(canvasText);
    });
  });

  test.describe("with reduced motion", () => {
    test.use({ reducedMotion: "reduce" });

    test("piles the numbers up at the same pace, and takes none away", async ({ page }) => {
      await openGame(page);
      await startRound(page, QUICK);
      const numbers = await playThrough(page);
      expectFlashRate((await recording(page)).beats, QUICK, { piled: true });
      await expect(card(page).locator(".flash-pile li")).toHaveText(numbers.map(String));
    });

    test("gives a right total without the scramble or the stars", async ({ page }) => {
      await openGame(page);
      await startRound(page, WARM_UP);
      const numbers = await playThrough(page);
      await answer(page, sumOf(numbers));
      await expect(message(page)).toHaveText(FLASH_GAME.right(String(sumOf(numbers))));
      await page.waitForTimeout(CELEBRATION_MS);
      const { beats, stars } = await recording(page);
      expect(stars).toBe(0);
      expect(beats.at(-1)?.shown, "the display never decodes a total").toBe("");
      await expect(card(page).locator(".flash-pile li"), "the numbers stay up").toHaveCount(WARM_UP.count);
    });
  });

  test.describe("without JavaScript", () => {
    test.use({ javaScriptEnabled: false });

    test("the sample round is the whole card, and keeps no room for a game", async ({ page }) => {
      await page.goto("/");
      await waitForFonts(page);
      await expect(card(page).locator(".flash-sample")).toBeVisible();
      await expect(game(page)).toHaveCount(0);
      expect(["0px", "auto"], "no height is kept").toContain(await stage(page).evaluate((element) => getComputedStyle(element).minHeight));
      const sample = await card(page).locator(".flash-sample").evaluate((element) => element.getBoundingClientRect().height);
      expect(await stageHeight(page)).toBeCloseTo(sample, 0);
    });

    test("keeps each sample number inside its tile at twice the text size", async ({ page }) => {
      await page.goto("/");
      await waitForFonts(page);
      // addStyleTag waits on the page's own script, which is off here: the size goes on <html> instead.
      await page.locator("html").evaluate((html) => {
        html.style.fontSize = "200%";
      });
      expect(await textOutside(page)).toEqual([]);
    });
  });
});

/**
 * Writes the most a round can show into the game, each result in turn: Lightning's largest total and
 * its sum, the longest pair of buttons, a hint, five two-digit tiles. Returns the stage's greatest
 * height along the way.
 */
function showTheLongestRound(page: Page): Promise<number> {
  return game(page).evaluate(
    (element, { copy, sum, total, numbers }) => {
      const set = (selector: string, text: string) => {
        element.querySelector(selector)!.textContent = text;
      };
      const stageElement = element.parentElement!;
      const [first, second] = element.querySelectorAll(".flash-choices button");
      set(".flash-hint", copy.invalidHint);
      set(".flash-digit", total);
      let most = 0;
      for (const [said, worked, one, two] of [
        [copy.right, "", copy.nextLevel, copy.playAgain],
        [copy.right, "", copy.playAgain, copy.changeSpeed],
        [copy.wrong, sum, copy.tryAgain, copy.nextLevel],
        [copy.wrong, sum, copy.tryAgain, copy.changeSpeed],
      ]) {
        set(".flash-message", said);
        set(".flash-sum", worked);
        first.textContent = one;
        second.textContent = two;
        most = Math.max(most, stageElement.getBoundingClientRect().height);
      }
      const pile = element.querySelector<HTMLElement>(".flash-pile")!;
      pile.style.setProperty("--flash-count", "5");
      pile.replaceChildren(...numbers.map((number) => Object.assign(document.createElement("li"), { className: "sample-number numerals", textContent: number })));
      return Math.max(most, stageElement.getBoundingClientRect().height);
    },
    {
      copy: {
        right: FLASH_GAME.right(String(sumOf(LONGEST_NUMBERS))),
        wrong: FLASH_GAME.wrong(String(sumOf(LONGEST_NUMBERS))),
        invalidHint: FLASH_GAME.invalidHint,
        nextLevel: FLASH_GAME.nextLevel,
        playAgain: FLASH_GAME.playAgain,
        tryAgain: FLASH_GAME.tryAgain,
        changeSpeed: FLASH_GAME.changeSpeed,
      },
      sum: formatSum(LONGEST_NUMBERS),
      total: String(sumOf(LONGEST_NUMBERS)),
      numbers: LONGEST_NUMBERS.map(String),
    },
  );
}

/**
 * Text sticking out of its speed pill or its tile (the sample's, laid out under the game, and the
 * reduced-motion pile's), and any part of the game reaching past the card.
 */
function textOutside(page: Page): Promise<string[]> {
  return card(page).evaluate((element) => {
    const inside = (part: Element, box: DOMRect) => {
      const range = document.createRange();
      range.selectNodeContents(part);
      const text = range.getBoundingClientRect();
      return text.left >= box.left - 0.5 && text.right <= box.right + 0.5;
    };
    const cardBox = element.getBoundingClientRect();
    const spilled = [...element.querySelectorAll(".flash-level span, .sample-number")].filter((part) => !inside(part, part.closest(".flash-level, .sample-number")!.getBoundingClientRect()));
    const past = [...element.querySelectorAll(".flash-game *")].filter((part) => part.getBoundingClientRect().right > cardBox.right + 0.5);
    return [...spilled, ...past].map((part) => `${part.tagName.toLowerCase()} "${(part.textContent ?? "").slice(0, 24)}"`);
  });
}

/** The long tasks (over 50ms) of a Lightning round answered right: the flashes, the scramble and the stars. */
async function longTasksWhilePlaying(page: Page): Promise<number[]> {
  await page.evaluate(() => {
    const tasks: number[] = [];
    (window as unknown as { longTasks: number[] }).longTasks = tasks;
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) tasks.push(Math.round(entry.duration));
    }).observe({ type: "longtask" });
  });
  await startRound(page, LIGHTNING);
  const numbers = await playThrough(page);
  await answer(page, sumOf(numbers));
  await expect(digit(page)).toHaveText(String(sumOf(numbers)));
  await page.waitForTimeout(CELEBRATION_MS);
  await button(page, FLASH_GAME.changeSpeed).click();
  const tasks = await page.evaluate(() => (window as unknown as { longTasks: number[] }).longTasks);
  return tasks.filter((duration) => duration > LONG_TASK_MS);
}
