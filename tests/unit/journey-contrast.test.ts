import { describe, expect, it } from "vitest";
import { ANSWER_CLASSES, TONE_CLASSES } from "@/components/journey/tones";
import { LEVELS, skyTone } from "@/content/levels";
import { contrastRatio } from "./helpers/contrast";
import { cssVariables, globalsCss } from "./helpers/read-tokens";

const css = cssVariables();
const colour = (token: string) => {
  const value = css.get(`color-${token}`);
  if (!value) throw new Error(`--color-${token} is not defined in globals.css`);
  return value;
};

/** The token a `text-…` or `bg-…` utility paints with. */
const token = (utility: string, prefix: "text" | "bg") => {
  const match = new RegExp(`(?:^|\\s)${prefix}-([a-z0-9-]+)`).exec(utility);
  if (!match) throw new Error(`No ${prefix}- utility in "${utility}"`);
  return match[1];
};

const AA_BODY = 4.5;
const AA_UI = 3;

/** Each level with every text role it shows, as [level, role, text token, sky token]. */
const TEXT_ON_SKIES = LEVELS.flatMap((level) =>
  Object.entries(TONE_CLASSES[skyTone(level.sky)]).map(([role, utility]) => [level.name, role, token(utility, "text"), level.sky] as const),
);

describe("Journey text on each level's sky passes WCAG AA (DESIGN.md §2, D8)", () => {
  it("checks every role of every level", () => {
    expect(TEXT_ON_SKIES).toHaveLength(LEVELS.length * Object.keys(TONE_CLASSES.light).length);
  });

  it.each(TEXT_ON_SKIES)("%s: %s text (%s) on %s", (_level, _role, text, sky) => {
    expect(contrastRatio(colour(text), colour(sky))).toBeGreaterThanOrEqual(AA_BODY);
  });

  it("gives both tones the same roles", () => {
    expect(Object.keys(TONE_CLASSES.dark)).toEqual(Object.keys(TONE_CLASSES.light));
  });

  it("keeps gold text off light skies (gold on ivory fails)", () => {
    for (const utility of Object.values(TONE_CLASSES.light)) {
      expect(token(utility, "text")).not.toMatch(/^gold/);
    }
  });
});

describe("Skip the journey", () => {
  it("is readable on the ivory page, in the colour its rule paints", () => {
    const rule = /\.journey-skip\s*\{[^}]*?\bcolor:\s*var\(--color-([a-z0-9-]+)\)/.exec(globalsCss);
    expect(rule, ".journey-skip sets a colour token in globals.css").not.toBeNull();
    expect(contrastRatio(colour(rule![1]), colour("ivory"))).toBeGreaterThanOrEqual(AA_BODY);
  });
});

describe("the answer pill", () => {
  it("is readable on its own gold, whatever the sky", () => {
    expect(contrastRatio(colour(token(ANSWER_CLASSES, "text")), colour(token(ANSWER_CLASSES, "bg")))).toBeGreaterThanOrEqual(AA_BODY);
  });
});

describe("each badge stands out from its sky (3:1 for graphics)", () => {
  it.each(LEVELS.map((level) => [level.name, level.sky] as const))("%s on %s: by its gold rim or its navy centre", (_level, sky) => {
    const rim = contrastRatio(colour("gold"), colour(sky));
    const centre = contrastRatio(colour("navy-800"), colour(sky));
    expect(Math.max(rim, centre)).toBeGreaterThanOrEqual(AA_UI);
  });
});
