import type { Locator, Page } from "@playwright/test";
import { STATS } from "../../src/content/stats";
import { ROLL_TOTAL_MS } from "../../src/lib/home/odometer";
import { EASE } from "../../src/lib/motion/tokens";
import { expect, test } from "./fixtures";
import { CLS_LIMIT, waitForReady } from "./helpers";

/**
 * The odometer on the stats (docs/PLAN.md Phase 6, 6c; DESIGN.md §6): the home chunk counts up a
 * stat still below the screen as it comes into view, its columns joining from the right, by
 * transform alone, within a second, and hands the stat its own text back; a stat already on screen
 * stays as it is; screen readers hear each number once; reduced motion keeps the numbers still. With
 * JavaScript off the numbers are the server's text (home-sections.spec.ts). The DOM work in detail:
 * odometer.test.tsx; the count's arithmetic: lib/home/odometer.test.ts.
 */
test.skip(process.env.E2E_CONTENT === "published", "The stats show only in the placeholder build (npm run build:e2e)");

/** The chunk arrives after `load`, once a section of its own is near: from the top of the page, it is. */
const CHUNK_TIMEOUT = 15_000;
/** Over 50 ms, a task holds up the page (the Long Tasks API's own line). */
const LONG_TASK_MS = 50;
/** Longer than any roll, so a stat that was going to roll has rolled and landed. */
const SETTLED_MS = ROLL_TOTAL_MS + 500;

const lead = (page: Page) => page.locator("#stats .stats-value").first();
const EASING = `cubic-bezier(${EASE.outExpo.join(", ")})`;
/** The stats' labels, hidden (their place kept) so that only a glyph's ink lies under a stat's line. */
const QUIET_LABELS = ".stats-label, .stats-as-of { visibility: hidden; }";
/** Darker than this luma (0–255) is ink: the navy numerals on ivory, their soft edges included. */
const INK_LUMA = 200;
/** A shot of a cell takes in this many of its own heights: its line, and the space below for a tail. */
const BELOW_LINE_SHOT = 1.4;

/** The ink in a PNG from row `fromRow` down, read in the page, as the test runner has no image decoder. */
function inkFromRow(page: Page, png: Buffer, fromRow: number): Promise<number> {
  return page.evaluate(
    async ({ base64, fromRow, threshold }) => {
      const bytes = Uint8Array.from(atob(base64), (character) => character.charCodeAt(0));
      const bitmap = await createImageBitmap(new Blob([bytes], { type: "image/png" }));
      const context = new OffscreenCanvas(bitmap.width, bitmap.height).getContext("2d")!;
      context.drawImage(bitmap, 0, 0);
      const { data } = context.getImageData(0, 0, bitmap.width, bitmap.height);
      let ink = 0;
      for (let at = fromRow * bitmap.width * 4; at < data.length; at += 4) {
        if (0.2126 * data[at] + 0.7152 * data[at + 1] + 0.0722 * data[at + 2] < threshold) ink += 1;
      }
      return ink;
    },
    { base64: png.toString("base64"), fromRow, threshold: INK_LUMA },
  );
}

/** The home page from the top, with the chunk in and the odometer's styles applied. */
async function openAtTop(page: Page): Promise<void> {
  await page.goto("/");
  await waitForReady(page);
  await expect(page.locator(".flash-stage[data-ready]"), "the home chunk arrived").toBeAttached({ timeout: CHUNK_TIMEOUT });
  await expect.poll(() => page.locator("#stats").evaluate((stats) => getComputedStyle(stats).getPropertyValue("--odometer"))).toBe("1");
}

/** Scrolls until `target` sits in the middle of the screen, and holds there (a smooth scroll may still run). */
async function bringToMiddle(target: Locator): Promise<void> {
  await expect
    .poll(() =>
      target.evaluate((element) => {
        const box = element.getBoundingClientRect();
        const offset = box.top + box.height / 2 - window.innerHeight / 2;
        if (Math.abs(offset) < 2) return true;
        window.scrollTo(0, window.scrollY + offset);
        return false;
      }),
    )
    .toBe(true);
}

interface RollAnimation {
  /** Its cell's class: a digit's, or a separator's. */
  cell: string;
  /** The properties its keyframes change. */
  properties: string[];
  delay: number;
  /** When it lands, from its start: its delay and its duration. */
  end: number;
  easing: string;
  /** How far through the roll it first moves: where the count reaches its column. */
  setOff: number;
}

/** The animation of each strip in a stat, left to right, read from the browser. */
function rollAnimations(value: Locator): Promise<RollAnimation[]> {
  return value.evaluate((element) =>
    [...element.querySelectorAll(".odometer-strip")].flatMap((strip) =>
      strip.getAnimations().map((animation) => {
        const effect = animation.effect as KeyframeEffect;
        const keyframes = effect.getKeyframes();
        const properties = new Set(keyframes.flatMap((frame) => Object.keys(frame)));
        for (const key of ["offset", "computedOffset", "easing", "composite"]) properties.delete(key);
        const moved = keyframes.find((frame) => frame.transform !== keyframes[0].transform);
        return {
          cell: strip.parentElement!.className,
          properties: [...properties],
          delay: Number(effect.getTiming().delay),
          end: Number(effect.getComputedTiming().endTime),
          easing: String(effect.getTiming().easing),
          setOff: Number(moved?.computedOffset ?? 1),
        };
      }),
    ),
  );
}

test("counts a stat up as it comes into view: transform only, from the right, within a second, then its own text", async ({ page }) => {
  await openAtTop(page);
  const value = lead(page);
  const text = await value.textContent();
  expect(await value.evaluate((element) => element.getBoundingClientRect().top >= window.innerHeight), "the stat starts below the screen").toBe(true);

  await bringToMiddle(value);
  await expect(value.locator(".odometer-digit").first(), "the digits turned into strips").toBeAttached();
  const rolls = await rollAnimations(value);
  const number = (text ?? "").replace(/^\D+|\D+$/g, "");
  expect(rolls, "a roll for each digit and each separator between them").toHaveLength(number.length);
  for (const roll of rolls) {
    expect(roll.properties, "transform alone").toEqual(["transform"]);
    expect(roll.delay, "every strip on one clock").toBe(0);
    expect(roll.end, "landed within the second").toBeLessThanOrEqual(ROLL_TOTAL_MS);
    expect(roll.easing).toBe(EASING);
  }
  // The number grows from the right: a column sets off no sooner than the one on its right, the first
  // one last, and a separator with the column on its left.
  const columns = rolls.filter((roll) => roll.cell === "odometer-digit").map((roll) => roll.setOff);
  expect(columns, "the columns join right to left").toEqual([...columns].sort((a, b) => b - a));
  expect(columns[0], "the first column joins after the units").toBeGreaterThan(columns[columns.length - 1]);
  rolls.forEach((roll, at) => {
    if (roll.cell === "odometer-separator") expect(roll.setOff, "a separator joins with the column on its left").toBe(rolls[at - 1].setOff);
  });

  await expect(value.locator(".odometer-digit"), "the strips go once the roll lands").toHaveCount(0, { timeout: SETTLED_MS });
  await expect(value).toHaveText(text ?? "");
  expect(await value.evaluate((element) => element.children.length), "plain text again, as the server drew it").toBe(0);
});

test("lands each digit and separator on the stat's own glyph beneath, so nothing moves when the strips go", async ({ page }) => {
  await openAtTop(page);
  const value = lead(page);
  await bringToMiddle(value);
  await expect(value.locator(".odometer-digit").first()).toBeAttached();
  // Hold every strip where it lands, and set each landed digit's box against the stat's own digit's.
  const offsets = await value.evaluate((element) => {
    for (const animation of element.getAnimations({ subtree: true })) {
      animation.pause();
      animation.currentTime = Number(animation.effect!.getComputedTiming().endTime);
    }
    const range = document.createRange();
    const box = (node: Node, at: number) => {
      range.setStart(node, at);
      range.setEnd(node, at + 1);
      return range.getBoundingClientRect();
    };
    // The stat's own text (React may split it into several nodes), from its first digit to its last.
    const characters = [...element.childNodes]
      .filter((node) => node.nodeType === Node.TEXT_NODE)
      .flatMap((node) => [...(node.textContent ?? "")].map((character, at) => ({ character, rect: box(node, at) })));
    const isDigit = ({ character }: { character: string }) => /\d/.test(character);
    const own = characters.slice(characters.findIndex(isDigit), characters.findLastIndex(isDigit) + 1).map(({ rect }) => rect);
    const landed = [...element.querySelectorAll(".odometer-strip")].map((strip) => {
      const text = strip.firstChild!;
      return box(text, (text.textContent ?? "").length - 1);
    });
    return { count: [own.length, landed.length], gaps: landed.map((rect, at) => Math.max(Math.abs(rect.left - own[at].left), Math.abs(rect.top - own[at].top))) };
  });
  expect(offsets.count[1], "a strip for each digit and separator").toBe(offsets.count[0]);
  for (const gap of offsets.gaps) expect(gap, "a landed glyph sits on its own glyph (CSS px)").toBeLessThan(0.5);

  await value.evaluate((element) => {
    for (const animation of element.getAnimations({ subtree: true })) animation.finish();
  });
  await expect(value.locator(".odometer-digit"), "the strips go once they land").toHaveCount(0);
});

test("draws each separator whole while it rolls: a comma's tail hangs below the line, and its window reaches it", async ({ page }) => {
  await openAtTop(page);
  await page.addStyleTag({ content: QUIET_LABELS });
  const value = lead(page);
  await bringToMiddle(value);
  const separators = value.locator(".odometer-separator");
  await expect(separators.first(), "the lead stat has a separator to roll").toBeAttached();
  // Hold every strip where it lands, and shoot each separator's window with the space below it; then
  // take the windows away and shoot again. The strips stay where they are, so whatever a window
  // hid, the second shot shows. (Set against the stat's own glyph instead, a strip's compositor
  // rounding, up to a device pixel, would be most of a comma's tail.)
  await value.evaluate((element) => {
    for (const animation of element.getAnimations({ subtree: true })) {
      animation.pause();
      animation.currentTime = Number(animation.effect!.getComputedTiming().endTime);
    }
  });
  const scale = await page.evaluate(() => window.devicePixelRatio);
  const windows = await separators.evaluateAll((cells) =>
    cells.map((cell) => {
      const { x, y, width, height } = cell.getBoundingClientRect();
      return { x, y, width, height };
    }),
  );
  const shoot = () => Promise.all(windows.map((box) => page.screenshot({ clip: { ...box, height: box.height * BELOW_LINE_SHOT } })));
  const windowed = await shoot();
  await separators.evaluateAll((cells) => {
    for (const cell of cells) (cell as HTMLElement).style.clipPath = "none";
  });
  const open = await shoot();
  for (const [at, box] of windows.entries()) {
    const belowLine = Math.ceil(box.height * scale);
    const whole = await inkFromRow(page, open[at], belowLine);
    expect(whole, "the comma hangs below its line (or this shows nothing)").toBeGreaterThan(0);
    expect(await inkFromRow(page, windowed[at], belowLine), "and its window shows all of it").toBe(whole);
  }
});

test("says each number once to screen readers while it rolls", async ({ page }) => {
  await openAtTop(page);
  const value = lead(page);
  await bringToMiddle(value);
  await expect(value.locator(".odometer-digit").first()).toBeAttached();
  const item = page.locator("#stats .stats-item").first();
  const spoken = await item.ariaSnapshot();
  const shown = STATS.items[0].value.toLocaleString("en-IN") + (STATS.items[0].suffix ?? "");
  expect(spoken.split(shown).length - 1, `"${shown}" once in ${spoken}`).toBe(1);
  expect(spoken, "no strip of digits").not.toMatch(/0\s*1\s*2\s*3/);
});

test("leaves the stats already on screen as the server drew them", async ({ page }) => {
  // Notes every stat that ever gets strips, from before the chunk can arrive.
  await page.addInitScript(() => {
    document.addEventListener("DOMContentLoaded", () => {
      const rolled = new Set<number>();
      (window as unknown as { rolled: Set<number> }).rolled = rolled;
      const values = [...document.querySelectorAll("#stats .stats-value")];
      new MutationObserver(() => {
        values.forEach((value, index) => {
          if (value.querySelector(".odometer-digit")) rolled.add(index);
        });
      }).observe(document.getElementById("stats")!, { childList: true, subtree: true });
    });
  });
  await page.goto("/#stats");
  await waitForReady(page);
  await expect(page.locator(".flash-stage[data-ready]")).toBeAttached({ timeout: CHUNK_TIMEOUT });
  await page.waitForTimeout(SETTLED_MS);

  const { onScreen, rolled } = await page.evaluate(() => ({
    onScreen: [...document.querySelectorAll("#stats .stats-value")].flatMap((value, index) => {
      const box = value.getBoundingClientRect();
      return box.bottom > 0 && box.top < window.innerHeight ? [index] : [];
    }),
    rolled: [...(window as unknown as { rolled: Set<number> }).rolled],
  }));
  expect(onScreen.length, "some stats are on screen").toBeGreaterThan(0);
  for (const index of onScreen) expect(rolled, `stat ${index + 1}, on screen, stayed as it was`).not.toContain(index);
});

test("moves nothing around it while it rolls", async ({ page }) => {
  await openAtTop(page);
  await page.evaluate(() => {
    const shifts: number[] = [];
    (window as unknown as { shifts: number[] }).shifts = shifts;
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries() as (PerformanceEntry & { value: number; hadRecentInput: boolean })[]) {
        if (!entry.hadRecentInput) shifts.push(entry.value);
      }
    }).observe({ type: "layout-shift" });
  });
  const value = lead(page);
  await bringToMiddle(value);
  await expect(value.locator(".odometer-digit").first()).toBeAttached();
  await expect(value.locator(".odometer-digit")).toHaveCount(0, { timeout: SETTLED_MS });
  const shifts = await page.evaluate(() => (window as unknown as { shifts: number[] }).shifts);
  expect(shifts.reduce((sum, shift) => sum + shift, 0), `layout shifts while rolling: ${JSON.stringify(shifts)}`).toBeLessThan(CLS_LIMIT);
});

test("rolls every stat with the CPU 4× slower and no long task", async ({ page }, testInfo) => {
  await openAtTop(page);
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
  await page.evaluate(() => {
    const tasks: number[] = [];
    (window as unknown as { longTasks: number[] }).longTasks = tasks;
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) tasks.push(Math.round(entry.duration));
    }).observe({ type: "longtask" });
  });
  const values = page.locator("#stats .stats-value");
  await bringToMiddle(values.last());
  await expect(page.locator("#stats .odometer-digit").first(), "a stat rolled").toBeAttached();
  await expect(page.locator("#stats .odometer-digit")).toHaveCount(0, { timeout: 4 * SETTLED_MS });
  const tasks = await page.evaluate(() => (window as unknown as { longTasks: number[] }).longTasks);
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 1 });
  testInfo.annotations.push({ type: "long tasks while rolling at 4× CPU (ms)", description: JSON.stringify(tasks) });
  expect(tasks.filter((duration) => duration > LONG_TASK_MS)).toEqual([]);
});

test.describe("with reduced motion", () => {
  test.use({ reducedMotion: "reduce" });

  test("never rolls: the numbers are there from the start", async ({ page }) => {
    await openAtTop(page);
    const value = lead(page);
    const text = await value.textContent();
    await bringToMiddle(value);
    await page.waitForTimeout(SETTLED_MS);
    await expect(page.locator("#stats .odometer-digit")).toHaveCount(0);
    await expect(value).toHaveText(text ?? "");
  });
});
