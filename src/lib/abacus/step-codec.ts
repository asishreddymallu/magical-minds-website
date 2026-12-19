/**
 * The Journey abacus's steps as one HTML attribute (`data-steps`), written by the server and read by
 * the motion chunk (docs/PLAN.md, Phase 5 "How it works"): the start and every step's rods, most
 * significant first, space-separated ("00348 00848 00548 …"). The rod each step changed is read back
 * from the digits, so the text stays short and a step that changes more than one rod is refused.
 */
import { digitToRod, type RodState } from "./model";
import type { StepPlan } from "./steps";

export interface DecodedStep {
  readonly digits: string;
  readonly rod: number;
}

export interface DecodedSteps {
  readonly start: string;
  readonly steps: readonly DecodedStep[];
}

export function encodeSteps({ start, steps }: Pick<StepPlan, "start" | "steps">): string {
  return [start, ...steps.map((step) => step.digits)].join(" ");
}

const changedRods = (before: string, after: string) => [...after].flatMap((digit, rod) => (digit === before[rod] ? [] : [rod]));

export function decodeSteps(text: string, rodCount: number): DecodedSteps {
  const states = text.split(" ");
  const shape = new RegExp(`^\\d{${rodCount}}$`);
  const bad = states.find((state) => !shape.test(state));
  if (bad !== undefined) throw new SyntaxError(`"${bad}" is not ${rodCount} rods of digits.`);
  const [start, ...rest] = states;
  const steps = rest.map((digits, index) => {
    const changed = changedRods(states[index], digits);
    if (changed.length !== 1) throw new SyntaxError(`A step changes one rod; ${states[index]} → ${digits} changes ${changed.length}.`);
    return { digits, rod: changed[0] };
  });
  return { start, steps };
}

/** The beads for each digit: "0627" is four rods. */
export function rodsFromDigits(digits: string): RodState[] {
  if (!/^\d+$/.test(digits)) throw new SyntaxError(`"${digits}" is not rods of digits.`);
  return [...digits].map((digit) => digitToRod(Number(digit)));
}
