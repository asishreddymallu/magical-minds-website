/**
 * The Flash Anzan game (docs/PLAN.md Phase 6, 6b), built by the HomeLive chunk into the "Why
 * abacus" card, next to its sample round (FlashGameShell). No framework: the game's DOM is made
 * here, swapped in by `data-ready` once flash-game.css applies, and every write is undone by the
 * function setupFlashGame returns.
 *
 * - Timing is lib/flash/schedule.ts: numbers never start less than 400 ms apart, and each shows for
 *   75% of its interval, then a blank. The beats chain, so a late timer only stretches a gap.
 * - Screen readers: the big digit is aria-hidden. A polite live region speaks "Get ready", each
 *   number, then "Type your total"; the result takes focus, so it is read out. Stop or Escape ends
 *   a round, and nothing ever waits on a clock for the answer.
 * - Reduced motion (read as each round starts): the numbers pile up as tiles at the same pace and
 *   stay. No blanks, no scramble, no star burst.
 * - Nothing moves: each screen, and each row of a round, holds every state it can show in one grid
 *   cell, those not in play inert (and so hidden), so it is always as tall as its tallest state.
 *   home-sections.css holds the stage at the game's height from the first paint.
 */
import { burst, clearBursts } from "@/components/journey/live/star-burst";
import { REDUCED_MOTION_QUERY } from "@/components/motion/use-page-signals";
import { FLASH_GAME } from "@/content/flash-game";
import { formatNumber, formatSum, parseAnswer, resultChoices, type ResultChoice } from "@/lib/flash/answer";
import { scrollAboveKeyboard } from "@/lib/flash/keyboard";
import { FLASH_LEVELS, flashLevel, flashNumbers, nextLevel, sumOf, type FlashLevel } from "@/lib/flash/rounds";
import { flashBeats, playBeats, type Cancel, type FlashBeat } from "@/lib/flash/schedule";
import { burstStars, starFlight } from "@/lib/journey/burst";
import { answerSettleTimes } from "@/lib/journey/progress";
import { scrambleFrame } from "@/lib/motion/scramble";

/**
 * Button.tsx's classes (DESIGN.md §8), copied so the chunk does not bring Button's motion library.
 * Without `px-7`: flash-game.css pads the game's buttons a little less, so two fit side by side on
 * a phone. Without `whitespace-nowrap`: at twice the text size a label wraps, rather than push the
 * card wider than the screen. flash-game.test.tsx checks the copy against Button.
 */
export const BUTTON_CLASSES =
  "inline-flex min-h-13 items-center justify-center gap-2 rounded-full text-body leading-none font-bold ui-transition md:min-h-12 disabled:pointer-events-none disabled:opacity-60";
export const PRIMARY_CLASSES = `${BUTTON_CLASSES} bg-navy-800 text-white hover:bg-navy-700`;
export const SECONDARY_CLASSES = `${BUTTON_CLASSES} border-2 border-navy-800 text-navy-800 hover:bg-navy-50`;

/** flash-game.css sets it on the stage: the game goes in only once its styles apply. */
export const STYLED_PROPERTY = "--flash-game";
/** How often, and how long, to look for those styles before leaving the sample be (ms). */
const STYLE_POLL_MS = 50;
export const STYLE_WAIT_MS = 10_000;
/** The star burst flies this much further than a Journey badge's: the display is far bigger. */
const BURST_SPREAD = 2.2;

const ANSWER_ID = "flash-answer";
const ANSWER_HINT_ID = "flash-answer-hint";
const PACE_HINT_ID = "flash-pace-hint";

/** Choosing a speed, or a round: flashing, waiting for the total, or showing the result. */
export type FlashState = "settings" | "flash" | "answer" | "result";

/** An element with these attributes and children. */
function h<Tag extends keyof HTMLElementTagNameMap>(
  tag: Tag,
  attributes: Record<string, string> = {},
  ...children: (Node | string)[]
): HTMLElementTagNameMap[Tag] {
  const element = document.createElement(tag);
  for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
  element.append(...children);
  return element;
}

interface SettingsParts {
  readonly screen: HTMLElement;
  readonly radios: readonly HTMLInputElement[];
  readonly slower: HTMLInputElement;
  readonly start: HTMLButtonElement;
}

/** The first screen: the speeds as a native radio group, "Slower pace" and Start. */
function buildSettings(): SettingsParts {
  const radios = FLASH_LEVELS.map((level, index) => {
    const radio = h("input", { type: "radio", name: "flash-level", value: level.id, class: "flash-level-input" });
    radio.checked = index === 0;
    return radio;
  });
  // The space keeps the name and the detail apart when read out ("Quick, 4 numbers"); in the grid it takes no room.
  const pills = FLASH_LEVELS.map(({ id }, index) =>
    h(
      "label",
      { class: "flash-level" },
      radios[index],
      h("span", { class: "flash-level-name" }, FLASH_GAME.levels[id].name),
      " ",
      h("span", { class: "flash-level-detail" }, FLASH_GAME.levels[id].detail),
    ),
  );
  const slower = h("input", { type: "checkbox", role: "switch", class: "switch-input", "aria-describedby": PACE_HINT_ID });
  const start = h("button", { type: "button", class: PRIMARY_CLASSES }, FLASH_GAME.start);
  const screen = h(
    "div",
    { class: "flash-settings" },
    h("p", {}, FLASH_GAME.intro),
    h("fieldset", { class: "flash-levels" }, h("legend", { class: "flash-legend" }, FLASH_GAME.levelsLegend), h("div", { class: "flash-level-row" }, ...pills)),
    h("label", { class: "flash-pace" }, slower, FLASH_GAME.slower),
    // The switch's description, where the choice is made: hidden, so reading on does not say it twice.
    h("p", { id: PACE_HINT_ID, hidden: "" }, FLASH_GAME.slowerHint),
    start,
  );
  return { screen, radios, slower, start };
}

interface RoundParts {
  readonly screen: HTMLElement;
  readonly display: HTMLElement;
  readonly digit: HTMLElement;
  readonly pile: HTMLOListElement;
  readonly dots: HTMLElement;
  readonly count: HTMLElement;
  readonly progress: HTMLElement;
  readonly label: HTMLElement;
  readonly result: HTMLElement;
  readonly message: HTMLElement;
  readonly sum: HTMLElement;
  readonly stop: HTMLButtonElement;
  readonly form: HTMLFormElement;
  readonly input: HTMLInputElement;
  readonly choices: HTMLElement;
  readonly choiceButtons: readonly [HTMLButtonElement, HTMLButtonElement];
  readonly hint: HTMLElement;
}

/**
 * A round: the display, then a status row (progress, the answer's label, or the result) and a
 * controls row (Stop, the answer with a line for its hints, or what next).
 */
function buildRound(): RoundParts {
  const digit = h("span", { class: "flash-digit numerals" });
  const pile = h("ol", { class: "sample-numbers flash-pile", role: "list" });
  const display = h("div", { class: "flash-display", "aria-hidden": "true" }, digit, pile);
  const dots = h("span", { class: "flash-dots" });
  const count = h("span");
  const progress = h("p", { class: "flash-progress" }, dots, count);
  const label = h("label", { class: "flash-label", for: ANSWER_ID }, FLASH_GAME.totalLabel);
  const message = h("p", { class: "flash-message" });
  const sum = h("p", { class: "flash-sum" });
  const result = h("div", { class: "flash-result", tabindex: "-1" }, message, sum);
  const stop = h("button", { type: "button", class: SECONDARY_CLASSES }, FLASH_GAME.stop);
  const input = h("input", {
    id: ANSWER_ID,
    class: "flash-input numerals",
    type: "text",
    inputmode: "numeric",
    enterkeyhint: "done",
    autocomplete: "off",
    spellcheck: "false",
    maxlength: "12",
    "aria-describedby": ANSWER_HINT_ID,
  });
  // The hint shares the answer's cell, so a phone's stacked result buttons fit in the height it takes.
  const hint = h("p", { id: ANSWER_HINT_ID, class: "flash-hint" });
  const form = h("form", { class: "flash-answer", novalidate: "" }, input, h("button", { type: "submit", class: PRIMARY_CLASSES }, FLASH_GAME.check), hint);
  const choiceButtons = [h("button", { type: "button", class: PRIMARY_CLASSES }), h("button", { type: "button", class: SECONDARY_CLASSES })] as const;
  const choices = h("div", { class: "flash-choices" }, ...choiceButtons);
  const screen = h(
    "div",
    { class: "flash-round" },
    display,
    h("div", { class: "flash-row" }, progress, label, result),
    h("div", { class: "flash-row" }, stop, form, choices),
  );
  return { screen, display, digit, pile, dots, count, progress, label, result, message, sum, stop, form, input, choices, choiceButtons, hint };
}

/** Which states show each part that shares a cell; in every other state it is inert. */
function statesOf(settings: SettingsParts, round: RoundParts): ReadonlyArray<readonly [HTMLElement, readonly FlashState[]]> {
  return [
    [settings.screen, ["settings"]],
    [round.screen, ["flash", "answer", "result"]],
    [round.progress, ["flash"]],
    [round.stop, ["flash"]],
    [round.label, ["answer"]],
    [round.form, ["answer"]],
    [round.result, ["result"]],
    [round.choices, ["result"]],
  ];
}

const doNothing = () => {};

/** The game: its DOM (`element`, not yet in the page), and everything it does. */
export class FlashGame {
  readonly element: HTMLElement;
  private readonly settings = buildSettings();
  private readonly round = buildRound();
  private readonly live = h("p", { class: "sr-only", "aria-live": "polite", "aria-atomic": "true" });
  private readonly states = statesOf(this.settings, this.round);
  private level: FlashLevel = FLASH_LEVELS[0];
  private numbers: readonly number[] = [];
  private reducedMotion = false;
  private choices: readonly ResultChoice[] = [];
  private stopBeats: Cancel = doNothing;
  private frame = 0;

  constructor() {
    this.element = h("div", { class: "flash-game" }, this.settings.screen, this.round.screen, this.live);
    this.show("settings");
    this.listen();
  }

  /** Focus on the speed that is picked: where a visitor who was in the sample carries on. */
  focusSettings(): void {
    this.checkedRadio().focus({ preventScroll: true });
  }

  /** Stops whatever is running and takes the game out of the page. */
  revert(): void {
    this.end();
    window.visualViewport?.removeEventListener("resize", this.keepFieldInView);
    this.element.remove();
  }

  private listen(): void {
    const { settings, round } = this;
    settings.start.addEventListener("click", () => this.start(flashLevel(this.checkedRadio().value)));
    round.stop.addEventListener("click", () => this.toSettings(settings.start));
    round.form.addEventListener("submit", (event) => {
      event.preventDefault();
      this.check();
    });
    round.input.addEventListener("input", () => this.hint(""));
    round.choiceButtons.forEach((button, index) =>
      button.addEventListener("click", () => {
        // Only a result has choices; the buttons are inert until then.
        const choice = this.choices[index];
        if (choice) this.choose(choice);
      }),
    );
    this.element.addEventListener("keydown", (event) => {
      // Start moves focus to Stop, and Stop to Start: a held Enter's repeats must not press the next one too.
      if (event.repeat && event.key === "Enter" && event.target instanceof HTMLButtonElement) {
        event.preventDefault();
        return;
      }
      // Escape while an input method is composing belongs to the composition.
      if (event.key !== "Escape" || event.isComposing || this.element.dataset.state === "settings") return;
      event.preventDefault();
      this.toSettings(settings.start);
    });
    window.visualViewport?.addEventListener("resize", this.keepFieldInView);
  }

  private checkedRadio(): HTMLInputElement {
    return this.settings.radios.find((radio) => radio.checked) ?? this.settings.radios[0];
  }

  private show(state: FlashState): void {
    this.element.dataset.state = state;
    for (const [part, states] of this.states) part.toggleAttribute("inert", !states.includes(state));
  }

  /** Moves focus to `target` if focus is in the game, or nowhere: never away from where the visitor went. */
  private focus(target: HTMLElement): void {
    const active = document.activeElement;
    if (active === null || active === document.body || this.element.contains(active)) target.focus({ preventScroll: true });
  }

  private announce(text: string): void {
    this.live.textContent = text;
  }

  private setDigit(text: string, word = false): void {
    this.round.digit.textContent = text;
    this.round.digit.toggleAttribute("data-word", word);
  }

  private hint(text: string): void {
    this.round.hint.textContent = text;
    if (text) this.round.input.setAttribute("aria-invalid", "true");
    else this.round.input.removeAttribute("aria-invalid");
  }

  private start(level: FlashLevel): void {
    this.end();
    const { round, settings } = this;
    this.level = level;
    this.numbers = flashNumbers(level, Math.random);
    this.reducedMotion = window.matchMedia(REDUCED_MOTION_QUERY).matches;
    for (const radio of settings.radios) radio.checked = radio.value === level.id;
    round.dots.replaceChildren(...this.numbers.map(() => h("i")));
    round.count.textContent = "";
    round.pile.replaceChildren();
    round.pile.style.setProperty("--flash-count", String(this.numbers.length));
    round.input.value = "";
    this.hint("");
    this.setDigit("");
    this.show("flash");
    this.focus(round.stop);
    const beats = flashBeats(this.numbers.length, level.intervalMs, settings.slower.checked);
    this.stopBeats = playBeats(beats, (beat) => this.beat(beat));
  }

  private beat(beat: FlashBeat): void {
    if (beat.kind === "ready") {
      this.setDigit(FLASH_GAME.ready, true);
      this.announce(FLASH_GAME.readySpoken);
    } else if (beat.kind === "show") {
      this.showNumber(beat.index);
    } else if (beat.kind === "blank") {
      if (!this.reducedMotion) this.setDigit("");
    } else {
      this.askForTotal();
    }
  }

  private showNumber(index: number): void {
    const { round } = this;
    const text = formatNumber(this.numbers[index]);
    if (this.reducedMotion) {
      this.setDigit("");
      round.pile.append(h("li", { class: "sample-number numerals" }, text));
    } else {
      this.setDigit(text);
    }
    round.dots.children[index]?.setAttribute("data-on", "");
    round.count.textContent = FLASH_GAME.progress(index + 1, this.numbers.length);
    this.announce(text);
  }

  private askForTotal(): void {
    if (!this.reducedMotion) this.setDigit("?");
    this.show("answer");
    this.announce(FLASH_GAME.typeTotal);
    this.focus(this.round.input);
  }

  private check(): void {
    const answer = parseAnswer(this.round.input.value);
    if (answer.kind === "number") {
      this.showResult(answer.value === sumOf(this.numbers));
      return;
    }
    // Not a wrong answer: a gentle word, and the field stays as it is.
    const hint = answer.kind === "empty" ? FLASH_GAME.emptyHint : FLASH_GAME.invalidHint;
    this.hint(hint);
    this.announce(hint);
  }

  private showResult(right: boolean): void {
    const { round } = this;
    const total = formatNumber(sumOf(this.numbers));
    round.message.textContent = right ? FLASH_GAME.right(total) : FLASH_GAME.wrong(total);
    round.sum.textContent = right ? "" : formatSum(this.numbers);
    this.choices = resultChoices(right, nextLevel(this.level.id) !== null);
    const labels: Record<ResultChoice, string> = {
      next: FLASH_GAME.nextLevel,
      again: right ? FLASH_GAME.playAgain : FLASH_GAME.tryAgain,
      settings: FLASH_GAME.changeSpeed,
    };
    round.choiceButtons.forEach((button, index) => {
      button.textContent = labels[this.choices[index]];
    });
    this.announce("");
    this.show("result");
    if (!this.reducedMotion) {
      if (right) this.celebrate(total);
      else this.setDigit(total);
    }
    this.focus(round.result);
  }

  /** The total decodes out of shuffling digits, left to right, as stars burst from the display. */
  private celebrate(total: string): void {
    const settleAt = answerSettleTimes(total.replace(/\D/g, "").length);
    const done = settleAt[settleAt.length - 1];
    const started = performance.now();
    const tick = (now: number) => {
      const elapsed = Math.max(0, now - started) / 1000;
      this.setDigit(scrambleFrame(total, elapsed, settleAt, Math.random));
      if (elapsed < done) this.frame = requestAnimationFrame(tick);
    };
    this.frame = requestAnimationFrame(tick);
    const flights = burstStars(sumOf(this.numbers)).map((star) => starFlight({ ...star, x: star.x * BURST_SPREAD, y: star.y * BURST_SPREAD }));
    burst(this.round.display, flights);
  }

  private choose(choice: ResultChoice): void {
    if (choice === "settings") this.toSettings(this.checkedRadio());
    else this.start(choice === "next" ? (nextLevel(this.level.id) ?? this.level) : this.level);
  }

  private toSettings(focusTarget: HTMLElement): void {
    this.end();
    this.announce("");
    this.show("settings");
    this.focus(focusTarget);
  }

  /** Stops the round's beats, the scramble and any stars still flying. */
  private end(): void {
    this.stopBeats();
    this.stopBeats = doNothing;
    cancelAnimationFrame(this.frame);
    clearBursts(this.round.display);
  }

  /** A phone keyboard opening over the answer field: scroll it, and the display if there is room, into view. */
  private readonly keepFieldInView = () => {
    const viewport = window.visualViewport;
    if (!viewport || document.activeElement !== this.round.input) return;
    // html's scroll-padding-top keeps clear of the sticky header.
    const header = Number.parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0;
    const scroll = scrollAboveKeyboard({
      visibleTop: viewport.offsetTop + header,
      visibleBottom: viewport.offsetTop + viewport.height,
      keepTop: this.round.display.getBoundingClientRect().top,
      fieldBottom: this.round.form.getBoundingClientRect().bottom,
    });
    if (scroll !== 0) window.scrollBy({ top: scroll, behavior: "instant" });
  };
}

/**
 * Calls `then` once flash-game.css applies to `stage`, at once or as the stylesheet arrives, or
 * `giveUp` after STYLE_WAIT_MS. The returned function stops looking.
 */
function whenStyled(stage: HTMLElement, then: () => void, giveUp: () => void): Cancel {
  let waited = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const look = () => {
    if (getComputedStyle(stage).getPropertyValue(STYLED_PROPERTY) !== "") {
      then();
    } else if (waited >= STYLE_WAIT_MS) {
      giveUp();
    } else {
      waited += STYLE_POLL_MS;
      timer = setTimeout(look, STYLE_POLL_MS);
    }
  };
  look();
  return () => clearTimeout(timer);
}

/**
 * Builds the game into `panel` (FlashGameShell's flash card) and swaps it in for the sample once its
 * styles apply. A visitor already in the sample (the details' summary has focus) carries on at the
 * game's speeds. Returns the undo: the sample is back as the server drew it.
 */
export function setupFlashGame(panel: HTMLElement, report: (error: unknown) => void): Cancel {
  const stage = panel.querySelector<HTMLElement>(".flash-stage");
  const sample = stage?.querySelector(".flash-sample");
  if (!stage || !sample) throw new Error("The flash card has no stage for the game.");
  const game = new FlashGame();
  const stopWaiting = whenStyled(
    stage,
    () => {
      const wasInSample = sample.contains(document.activeElement);
      stage.append(game.element);
      stage.setAttribute("data-ready", "");
      if (wasInSample) game.focusSettings();
    },
    () => report(new Error("The flash game's styles did not load; the sample round stays.")),
  );
  return () => {
    stopWaiting();
    game.revert();
    stage.removeAttribute("data-ready");
  };
}
