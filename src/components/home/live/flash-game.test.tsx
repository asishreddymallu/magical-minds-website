// @vitest-environment jsdom
/**
 * The Flash Anzan game's DOM work (flash-game.ts) on fake timers: the swap, a round's beats, the
 * answers, focus, Stop and Escape, reduced motion, the phone keyboard and the undo. The flash rate
 * is proven exactly in lib/flash/schedule.test.ts, and in a real browser by flash-game.spec.ts.
 */
import { cleanup, render, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FlashGameShell } from "@/components/home/FlashGameShell";
import { Button } from "@/components/ui/Button";
import { FLASH_GAME } from "@/content/flash-game";
import { formatSum } from "@/lib/flash/answer";
import { FLASH_LEVELS, flashNumbers, sumOf, type FlashLevel } from "@/lib/flash/rounds";
import { FLASH_FLOOR_MS, READY_MS, onsetInterval } from "@/lib/flash/schedule";
import { seededRandom } from "@/lib/seeded-random";
import { STYLE_WAIT_MS } from "./dom";
import { PRIMARY_CLASSES, SECONDARY_CLASSES, STYLED_PROPERTY, setupFlashGame } from "./flash-game";

const stars = vi.hoisted(() => ({ burst: vi.fn(), clearBursts: vi.fn() }));
vi.mock("@/components/journey/live/star-burst", () => stars);

const [WARM_UP, QUICK, LIGHTNING] = FLASH_LEVELS;
const SEED = 11;

let styled = true;
let reducedMotion = false;
let panel: HTMLElement;
let undo: () => void = () => {};
const report = vi.fn();

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "Date", "performance", "requestAnimationFrame", "cancelAnimationFrame"] });
  styled = true;
  reducedMotion = false;
  report.mockClear();
  stars.burst.mockClear();
  vi.stubGlobal("matchMedia", (query: string) => ({ matches: query.includes("reduce") && reducedMotion }));
  // jsdom applies no stylesheets: the game's styles "apply" when `styled` says so.
  vi.spyOn(window, "getComputedStyle").mockImplementation(
    () => ({ getPropertyValue: (name: string) => (styled && name === STYLED_PROPERTY ? "1" : ""), scrollPaddingTop: "96px" }) as unknown as CSSStyleDeclaration,
  );
  const { container } = render(
    <>
      <FlashGameShell />
      <button type="button">Elsewhere on the page</button>
    </>,
  );
  panel = container.querySelector<HTMLElement>("[data-home-live='flash']")!;
});

afterEach(() => {
  undo();
  undo = () => {};
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const card = () => within(panel);
const stage = () => panel.querySelector<HTMLElement>(".flash-stage")!;
const game = () => panel.querySelector<HTMLElement>(".flash-game");
const state = () => game()?.dataset.state;
const digit = () => panel.querySelector(".flash-digit")!.textContent;
const spoken = () => panel.querySelector("[aria-live='polite']")!.textContent;
const field = () => card().getByRole<HTMLInputElement>("textbox", { name: FLASH_GAME.totalLabel });
const message = () => panel.querySelector(".flash-message")!.textContent;
const choices = () => [...panel.querySelectorAll(".flash-choices button")].map((button) => button.textContent);
const press = (name: string) => card().getByRole("button", { name }).click();

function setUp() {
  undo = setupFlashGame(panel, report);
}

/** Picks a speed (and Slower pace), seeds Math.random, presses Start; gives the numbers the round will flash. */
function startRound(level: FlashLevel, slower = false): number[] {
  vi.spyOn(Math, "random").mockImplementation(seededRandom(SEED));
  card().getByRole("radio", { name: new RegExp(FLASH_GAME.levels[level.id].name) }).click();
  const pace = card().getByRole<HTMLInputElement>("switch", { name: FLASH_GAME.slower });
  if (pace.checked !== slower) pace.click();
  press(FLASH_GAME.start);
  return flashNumbers(level, seededRandom(SEED));
}

/**
 * Plays the round's beats one timer at a time, noting when each happened and what the display then
 * showed (and `note`, if given). The round's beats are the only timers until it asks for the total.
 */
function playThrough(note: () => string = () => ""): Array<{ at: number; digit: string | null; spoken: string | null; noted: string }> {
  const started = Date.now();
  const seen = [];
  while (state() === "flash" && vi.getTimerCount() > 0) {
    vi.advanceTimersToNextTimer();
    seen.push({ at: Date.now() - started, digit: digit(), spoken: spoken(), noted: note() });
  }
  return seen;
}

/** Lets a long time pass: for showing that nothing more happens. */
const waitLong = () => vi.advanceTimersByTime(STYLE_WAIT_MS * 2);

function answer(text: string) {
  field().value = text;
  press(FLASH_GAME.check);
}

describe("the game's buttons", () => {
  it("look like Button's, padded a little less, and may wrap", () => {
    const { getByRole } = render(
      <>
        <Button>Primary</Button>
        <Button variant="secondary">Secondary</Button>
      </>,
    );
    const classes = (name: string) => new Set(getByRole("button", { name }).className.split(" "));
    const left = ["px-7", "whitespace-nowrap"];
    expect(classes("Primary")).toEqual(new Set([...PRIMARY_CLASSES.split(" "), ...left]));
    expect(classes("Secondary")).toEqual(new Set([...SECONDARY_CLASSES.split(" "), ...left]));
  });
});

describe("setupFlashGame: the swap", () => {
  it("swaps the game in once its styles apply, in the sample's cell, and undoes it all", () => {
    styled = false;
    setUp();
    expect(game()).toBeNull();
    expect(stage().hasAttribute("data-ready")).toBe(false);

    styled = true;
    vi.advanceTimersByTime(50);
    expect(game()?.parentElement).toBe(stage());
    expect(stage().hasAttribute("data-ready")).toBe(true);
    expect(state()).toBe("settings");

    undo();
    expect(game()).toBeNull();
    expect(stage().hasAttribute("data-ready")).toBe(false);
    expect(panel.querySelector(".flash-sample")).not.toBeNull();
  });

  it("carries a visitor who was in the sample on to the picked speed", () => {
    panel.querySelector<HTMLElement>("summary")!.focus();
    setUp();
    expect(document.activeElement).toBe(card().getByRole("radio", { name: /Warm-up/ }));
  });

  it("leaves focus where it was otherwise", () => {
    setUp();
    expect(document.activeElement).toBe(document.body);
  });

  it("gives up after 10 s without its styles, leaving the sample, and says why", () => {
    styled = false;
    setUp();
    vi.advanceTimersByTime(STYLE_WAIT_MS + 100);
    expect(game()).toBeNull();
    expect(report).toHaveBeenCalledOnce();

    styled = true;
    waitLong();
    expect(game(), "it has stopped looking").toBeNull();
  });

  it("stops looking when undone first", () => {
    styled = false;
    setUp();
    undo();
    styled = true;
    waitLong();
    expect(game()).toBeNull();
    expect(report).not.toHaveBeenCalled();
  });

  it("throws for a card without a stage, so HomeLive reports it", () => {
    expect(() => setupFlashGame(document.createElement("div"), report)).toThrow(/no stage/);
  });

  it("names its speeds, its pace switch and Start, with the screen-reader hint on the switch, said once", () => {
    setUp();
    expect(card().getByRole("group", { name: FLASH_GAME.levelsLegend })).not.toBeNull();
    expect(card().getAllByRole("radio").map((radio) => radio.getAttribute("value"))).toEqual(FLASH_LEVELS.map(({ id }) => id));
    expect(card().getByRole("radio", { name: "Quick 4 numbers" })).not.toBeNull();
    expect(card().getByRole("switch", { name: FLASH_GAME.slower, description: FLASH_GAME.slowerHint })).not.toBeNull();
    expect(card().getByRole("button", { name: FLASH_GAME.start }).hasAttribute("aria-describedby")).toBe(false);
    const hint = [...panel.querySelectorAll("p")].find((paragraph) => paragraph.textContent === FLASH_GAME.slowerHint)!;
    expect(hint.hidden, "not read again after the switch").toBe(true);
  });
});

describe("a round", () => {
  beforeEach(setUp);

  it("shows Ready… for 600 ms, each number for 75% of its interval with a blank after it, then asks for the total", () => {
    const numbers = startRound(QUICK);
    expect(state()).toBe("flash");
    expect(document.activeElement).toBe(card().getByRole("button", { name: FLASH_GAME.stop }));

    expect(playThrough().map(({ at, digit }) => `${at} ${digit}`)).toEqual([
      `0 ${FLASH_GAME.ready}`,
      `${READY_MS} ${numbers[0]}`,
      "1200 ",
      `1400 ${numbers[1]}`,
      "2000 ",
      `2200 ${numbers[2]}`,
      "2800 ",
      `3000 ${numbers[3]}`,
      "3600 ",
      "3800 ?",
    ]);
    expect(state()).toBe("answer");
    expect(document.activeElement).toBe(field());
  });

  it("fills a dot per number, with the count beside them", () => {
    startRound(WARM_UP);
    vi.advanceTimersByTime(READY_MS + WARM_UP.intervalMs);
    const dots = [...panel.querySelectorAll(".flash-dots i")].map((dot) => dot.hasAttribute("data-on"));
    expect(dots).toEqual([true, true, false]);
    expect(panel.querySelector(".flash-progress")!.textContent).toBe(FLASH_GAME.progress(2, 3));
  });

  it("speaks Get ready, each number, then Type your total; the digits are hidden from screen readers", () => {
    const numbers = startRound(WARM_UP);
    const said = playThrough().map(({ spoken }) => spoken);
    expect(said).toEqual([FLASH_GAME.readySpoken, ...numbers.flatMap((number) => [String(number), String(number)]), FLASH_GAME.typeTotal]);
    expect(panel.querySelector(".flash-display")!.getAttribute("aria-hidden")).toBe("true");
  });

  it.each(FLASH_LEVELS.flatMap((level) => [false, true].map((slower) => [level, slower] as const)))(
    "keeps numbers at least 400 ms apart, with a blank after each: %s, slower %s",
    (level, slower) => {
      startRound(level, slower);
      const seen = playThrough();
      const shown = seen.filter(({ digit }) => digit !== "" && digit !== FLASH_GAME.ready && digit !== "?");
      const interval = onsetInterval(level.intervalMs, slower);
      shown.slice(1).forEach(({ at }, index) => {
        expect(at - shown[index].at).toBeGreaterThanOrEqual(Math.max(FLASH_FLOOR_MS, interval));
      });
      seen.forEach(({ digit }, index) => {
        if (index > 0 && seen[index - 1].digit !== "" && seen[index - 1].digit !== FLASH_GAME.ready) expect(digit === "" || digit === "?").toBe(true);
      });
      expect(shown).toHaveLength(level.count);
    },
  );

  it("lets only the parts of the moment be reached: Stop while flashing, the field when asked", () => {
    startRound(WARM_UP);
    const inert = (selector: string) => panel.querySelector(selector)!.hasAttribute("inert");
    expect([inert(".flash-settings"), inert(".flash-round"), inert(".flash-progress"), inert(".flash-answer"), inert(".flash-result")]).toEqual([
      true,
      false,
      false,
      true,
      true,
    ]);
    playThrough();
    expect([inert(".flash-progress"), inert(".flash-answer"), inert(".flash-label"), inert(".flash-choices")]).toEqual([true, false, false, true]);
  });
});

describe("answers", () => {
  beforeEach(setUp);

  it("cheers a right total, decodes it in the display with a star burst, and offers the next level", () => {
    const numbers = startRound(WARM_UP);
    playThrough();
    answer(String(sumOf(numbers)));

    expect(state()).toBe("result");
    expect(message()).toBe(FLASH_GAME.right(String(sumOf(numbers))));
    expect(panel.querySelector(".flash-sum")!.textContent).toBe("");
    expect(choices()).toEqual([FLASH_GAME.nextLevel, FLASH_GAME.playAgain]);
    expect(document.activeElement).toBe(panel.querySelector(".flash-result"));
    expect(stars.burst).toHaveBeenCalledOnce();

    vi.advanceTimersByTime(1000);
    expect(digit()).toBe(String(sumOf(numbers)));
  });

  it("answers a wrong total kindly, with the whole sum, and offers to try again or move on", () => {
    const numbers = startRound(WARM_UP);
    playThrough();
    answer(String(sumOf(numbers) + 1));

    expect(message()).toBe(FLASH_GAME.wrong(String(sumOf(numbers))));
    expect(panel.querySelector(".flash-sum")!.textContent).toBe(formatSum(numbers));
    expect(choices()).toEqual([FLASH_GAME.tryAgain, FLASH_GAME.nextLevel]);
    expect(digit()).toBe(String(sumOf(numbers)));
    expect(stars.burst).not.toHaveBeenCalled();
  });

  it("reads a total written with spaces or commas", () => {
    const numbers = startRound(LIGHTNING);
    playThrough();
    answer(` ${[...String(sumOf(numbers))].join(",")} `);
    expect(message()).toBe(FLASH_GAME.right(String(sumOf(numbers))));
  });

  it("asks gently for a total when the field is empty or not a number, and never marks it wrong", () => {
    startRound(WARM_UP);
    playThrough();
    answer("");
    expect(state()).toBe("answer");
    expect(panel.querySelector(".flash-hint")!.textContent).toBe(FLASH_GAME.emptyHint);
    expect(field().getAttribute("aria-invalid")).toBe("true");
    expect(spoken()).toBe(FLASH_GAME.emptyHint);

    answer("12.5");
    expect(panel.querySelector(".flash-hint")!.textContent).toBe(FLASH_GAME.invalidHint);

    field().value = "1";
    field().dispatchEvent(new Event("input", { bubbles: true }));
    expect(panel.querySelector(".flash-hint")!.textContent).toBe("");
    expect(field().hasAttribute("aria-invalid")).toBe(false);
  });

  it("goes on to the next level, picked in the settings too", () => {
    const numbers = startRound(WARM_UP);
    playThrough();
    answer(String(sumOf(numbers)));
    press(FLASH_GAME.nextLevel);
    expect(state()).toBe("flash");
    expect(card().getByRole<HTMLInputElement>("radio", { name: /Quick/ }).checked).toBe(true);
    expect(panel.querySelectorAll(".flash-dots i")).toHaveLength(QUICK.count);
  });

  it("plays the same level again", () => {
    const numbers = startRound(QUICK);
    playThrough();
    answer("0");
    press(FLASH_GAME.tryAgain);
    expect(state()).toBe("flash");
    expect(card().getByRole<HTMLInputElement>("radio", { name: /Quick/ }).checked).toBe(true);
    expect(numbers).toHaveLength(QUICK.count);
  });

  it("has nothing to choose before a result", () => {
    panel.querySelector<HTMLButtonElement>(".flash-choices button")!.click();
    expect(state()).toBe("settings");
  });

  it("after the last level, offers a change of speed, which goes back to the speeds", () => {
    const numbers = startRound(LIGHTNING);
    playThrough();
    answer(String(sumOf(numbers)));
    expect(choices()).toEqual([FLASH_GAME.playAgain, FLASH_GAME.changeSpeed]);

    press(FLASH_GAME.changeSpeed);
    expect(state()).toBe("settings");
    expect(document.activeElement).toBe(card().getByRole("radio", { name: /Lightning/ }));
  });
});

describe("stopping", () => {
  beforeEach(setUp);

  it("Stop ends the round at once and goes back to Start", () => {
    startRound(QUICK);
    vi.advanceTimersByTime(READY_MS + 100);
    const shown = digit();
    press(FLASH_GAME.stop);

    expect(state()).toBe("settings");
    expect(document.activeElement).toBe(card().getByRole("button", { name: FLASH_GAME.start }));
    expect(spoken()).toBe("");

    waitLong();
    expect(state()).toBe("settings");
    expect(digit(), "no beat played after Stop").toBe(shown);
    expect(spoken()).toBe("");
  });

  it("Escape does too, from the answer as well; in the settings it does nothing", () => {
    startRound(WARM_UP);
    playThrough();
    field().dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    expect(state()).toBe("settings");

    const escape = new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true });
    card().getByRole("button", { name: FLASH_GAME.start }).dispatchEvent(escape);
    expect(escape.defaultPrevented).toBe(false);
  });

  it("a held Enter does not press the button that focus moves to", () => {
    startRound(QUICK);
    const stop = card().getByRole("button", { name: FLASH_GAME.stop });
    expect(document.activeElement).toBe(stop);

    const held = new KeyboardEvent("keydown", { key: "Enter", repeat: true, bubbles: true, cancelable: true });
    stop.dispatchEvent(held);
    expect(held.defaultPrevented, "a repeat of the Enter that pressed Start").toBe(true);
    const pressed = new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true });
    stop.dispatchEvent(pressed);
    expect(pressed.defaultPrevented, "a new press of Enter").toBe(false);
    expect(state()).toBe("flash");
  });

  it("leaves Escape to an input method that is composing", () => {
    startRound(WARM_UP);
    playThrough();
    const composing = new KeyboardEvent("keydown", { key: "Escape", isComposing: true, bubbles: true, cancelable: true });
    field().dispatchEvent(composing);
    expect(state()).toBe("answer");
    expect(composing.defaultPrevented).toBe(false);
  });

  it("Escape while a right total decodes stops the scramble and takes the stars away", () => {
    const numbers = startRound(WARM_UP);
    playThrough();
    answer(String(sumOf(numbers)));
    vi.advanceTimersByTime(50);
    stars.clearBursts.mockClear();
    panel.querySelector(".flash-result")!.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));

    expect(state()).toBe("settings");
    expect(stars.clearBursts).toHaveBeenCalledWith(panel.querySelector(".flash-display"));
    const shown = digit();
    waitLong();
    expect(digit(), "no frame of the scramble after Escape").toBe(shown);
  });

  it("never takes focus from where the visitor went", () => {
    startRound(WARM_UP);
    const elsewhere = document.querySelector<HTMLButtonElement>("button:not(.flash-game button)")!;
    elsewhere.focus();
    playThrough();
    expect(state()).toBe("answer");
    expect(document.activeElement).toBe(elsewhere);
  });

  it("the undo stops a round under way", () => {
    startRound(QUICK);
    vi.advanceTimersByTime(READY_MS);
    const display = panel.querySelector(".flash-digit")!;
    const shown = display.textContent;
    undo();
    undo = () => {};
    expect(game()).toBeNull();

    waitLong();
    expect(display.textContent, "no beat played after the undo").toBe(shown);
  });
});

describe("reduced motion", () => {
  beforeEach(() => {
    reducedMotion = true;
    setUp();
  });

  it("piles the numbers up as tiles at the same pace, and nothing ever goes", () => {
    const numbers = startRound(QUICK);
    const tiles = () => [...panel.querySelectorAll(".flash-pile li")].map((tile) => tile.textContent).join(" ");
    const seen = playThrough(tiles).map(({ at, noted }) => `${at} ${noted}`.trim());
    expect(seen).toEqual([
      "0",
      `600 ${numbers[0]}`,
      `1200 ${numbers[0]}`,
      `1400 ${numbers.slice(0, 2).join(" ")}`,
      `2000 ${numbers.slice(0, 2).join(" ")}`,
      `2200 ${numbers.slice(0, 3).join(" ")}`,
      `2800 ${numbers.slice(0, 3).join(" ")}`,
      `3000 ${numbers.join(" ")}`,
      `3600 ${numbers.join(" ")}`,
      `3800 ${numbers.join(" ")}`,
    ]);
    expect(digit()).toBe("");
    expect(panel.querySelector<HTMLElement>(".flash-pile")!.style.getPropertyValue("--flash-count")).toBe("4");
  });

  it("shows a right total without the scramble or the star burst", () => {
    const numbers = startRound(WARM_UP);
    playThrough();
    answer(String(sumOf(numbers)));
    expect(message()).toBe(FLASH_GAME.right(String(sumOf(numbers))));
    expect(stars.burst).not.toHaveBeenCalled();
    expect(digit()).toBe("");
    waitLong();
    expect(digit(), "no scramble either").toBe("");
  });
});

describe("the phone keyboard", () => {
  let viewport: EventTarget & { offsetTop: number; height: number };
  const scrollBy = () => window.scrollBy;

  beforeEach(() => {
    viewport = Object.assign(new EventTarget(), { offsetTop: 0, height: 400 });
    Object.defineProperty(window, "visualViewport", { value: viewport, configurable: true });
    vi.spyOn(window, "scrollBy").mockImplementation(() => {});
    setUp();
  });

  afterEach(() => {
    Reflect.deleteProperty(window, "visualViewport");
  });

  const box = (selector: string, top: number, bottom: number) =>
    vi.spyOn(panel.querySelector(selector)!, "getBoundingClientRect").mockReturnValue({ top, bottom } as DOMRect);

  it("scrolls the field up above the keyboard as it opens", () => {
    startRound(WARM_UP);
    playThrough();
    box(".flash-display", 300, 450);
    box(".flash-answer", 520, 572);
    viewport.dispatchEvent(new Event("resize"));
    expect(scrollBy()).toHaveBeenCalledWith({ top: 572 + 12 - 400, behavior: "instant" });
  });

  it("leaves the page alone while the field does not have focus, and once undone", () => {
    startRound(WARM_UP);
    viewport.dispatchEvent(new Event("resize"));
    playThrough();
    box(".flash-display", 300, 450);
    box(".flash-answer", 520, 572);
    undo();
    undo = () => {};
    viewport.dispatchEvent(new Event("resize"));
    expect(scrollBy()).not.toHaveBeenCalled();
  });
});
