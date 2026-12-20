import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { contrastRatio, mixHex } from "./helpers/contrast";
import { cssVariables } from "./helpers/read-tokens";

const css = cssVariables();
const colour = (token: string) => {
  const value = css.get(`color-${token}`);
  if (!value) throw new Error(`--color-${token} is not defined in globals.css`);
  return value;
};

const sectionsCss = readFileSync(new URL("../../src/app/home-sections.css", import.meta.url), "utf8");

const AA_BODY = 4.5;

describe("the home sections' text passes WCAG AA (DESIGN.md §2; docs/PLAN.md, Phase 6)", () => {
  it.each([
    ["navy-500", "ivory", "the stats' 'as of' line and the eyebrows on ivory"],
    ["navy-500", "navy-50", "the eyebrow on the gallery band"],
    ["navy-800", "navy-50", "the gallery heading and the Pause label"],
    ["navy-800", "ivory-deep", "the flash card's heading, numerals and total"],
    ["ink", "ivory-deep", "the flash card's text"],
    ["navy-800", "white", "the sample numerals and testimonial names"],
    ["ink", "white", "a testimonial's quote"],
    ["navy-950", "gold", "the PLACEHOLDER badge"],
    ["white", "navy-950", "JourneyEnd's heading over its beads"],
  ])("%s on %s (%s)", (foreground, background) => {
    expect(contrastRatio(colour(foreground), colour(background))).toBeGreaterThanOrEqual(AA_BODY);
  });
});

describe("a testimonial beside the centred one stays readable", () => {
  /** The lowest opacity the depth animation gives a card, read from the CSS so they cannot drift. */
  const sideOpacity = (() => {
    const match = /@keyframes testimonial-depth \{\s*0%,\s*100% \{\s*opacity:\s*([\d.]+)/.exec(sectionsCss);
    if (!match) throw new Error("home-sections.css no longer sets a side opacity in testimonial-depth");
    return Number(match[1]);
  })();

  it("keeps the quote above 4.5:1 at the side opacity, over the ivory page", () => {
    // The card is white over ivory at this opacity, and its ink text is mixed the same way.
    const card = mixHex(colour("white"), colour("ivory"), sideOpacity);
    const text = mixHex(colour("ink"), colour("ivory"), sideOpacity);
    expect(contrastRatio(text, card)).toBeGreaterThanOrEqual(AA_BODY);
  });

  it("uses the same opacity with the blur", () => {
    const blur = /@keyframes testimonial-depth-blur \{\s*0%,\s*100% \{\s*filter:[^;]+;\s*opacity:\s*([\d.]+)/.exec(sectionsCss);
    expect(Number(blur?.[1])).toBe(sideOpacity);
  });
});

describe("the gold marker is decoration, never text", () => {
  it("is a shape under the phrase: gold strokes, with no text of their own", () => {
    expect(/\.marker-line[\s\S]*?stroke:\s*var\(--color-gold\)/.test(sectionsCss)).toBe(true);
  });

  it("would fail as gold text on ivory, which is why it is a shape", () => {
    expect(contrastRatio(colour("gold"), colour("ivory"))).toBeLessThan(3);
  });
});
