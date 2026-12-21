/**
 * The Flash Anzan game's words (docs/PLAN.md Phase 6, 6b), in a module of their own so the lazy
 * HomeLive chunk takes only these and not all of home.ts. Warm and never shaming: a wrong total is
 * "so close", and nothing ever runs against a clock (DESIGN.md §1).
 * ⚠️ PLACEHOLDER: the level names are neutral until the academy confirms its speeds (D19).
 */
import type { FlashLevelId } from "@/lib/flash/rounds";

export const FLASH_GAME = {
  intro: "Numbers flash up one at a time. Add them up in your head.",
  levelsLegend: "Speed",
  levels: {
    "warm-up": { name: "Warm-up", detail: "3 numbers" },
    quick: { name: "Quick", detail: "4 numbers" },
    lightning: { name: "Lightning", detail: "5 big numbers" },
  } satisfies Record<FlashLevelId, { name: string; detail: string }>,
  slower: "Slower pace",
  /** Screen readers hear it with Start: the numbers come at the pace their speech can follow. */
  slowerHint: "Using a screen reader? Turn on Slower pace to hear each number in time.",
  start: "Start",
  stop: "Stop",
  /** On screen before the first number; screen readers hear `readySpoken`. */
  ready: "Ready…",
  readySpoken: "Get ready",
  progress: (shown: number, count: number) => `${shown} of ${count}`,
  totalLabel: "Your total",
  /** Spoken after the last number, as the answer field takes focus. */
  typeTotal: "Type your total",
  check: "Check",
  emptyHint: "Type your total first.",
  invalidHint: "Use digits only, like 26.",
  right: (total: string) => `Yes! ${total}. That's abacus thinking.`,
  wrong: (total: string) => `So close: it was ${total}.`,
  tryAgain: "Try again",
  playAgain: "Play again",
  nextLevel: "Next level",
  changeSpeed: "Change speed",
} as const;
