/**
 * The EASE curves as CSS easings, for the Web Animations API, as globals.css has them
 * (tests/unit/design-tokens.test.ts keeps them in step). Kept apart from tokens.ts: the hero
 * imports the tokens before load, and only the Journey's motion chunk needs these.
 */
import { type CubicBezier, EASE } from "./tokens";

const cssCurve = (curve: CubicBezier) => `cubic-bezier(${curve.join(", ")})`;

export const CSS_EASE = {
  outExpo: cssCurve(EASE.outExpo),
  inOut: cssCurve(EASE.inOut),
} as const satisfies Record<keyof typeof EASE, string>;
