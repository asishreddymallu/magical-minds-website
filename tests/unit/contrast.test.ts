import { describe, expect, it } from "vitest";
import { contrastRatio } from "./helpers/contrast";
import { cssVariables } from "./helpers/read-tokens";

const css = cssVariables();
const colour = (token: string) => {
  const value = css.get(`color-${token}`);
  if (!value) throw new Error(`--color-${token} is not defined in globals.css`);
  return value;
};

const AA_BODY = 4.5;
const AA_LARGE_AND_UI = 3;

describe("contrastRatio", () => {
  it("is 21 for black on white and 1 for a colour on itself", () => {
    expect(contrastRatio("#000000", "#ffffff")).toBeCloseTo(21, 5);
    expect(contrastRatio("#ffd23f", "#ffd23f")).toBe(1);
  });

  it("rejects values that are not 6-digit hex", () => {
    expect(() => contrastRatio("gold", "#ffffff")).toThrow(/hex/);
  });
});

describe("brand text pairs pass WCAG AA (DESIGN.md §2)", () => {
  it.each([
    ["ink", "ivory", "body text on light"],
    ["ink", "white", "body text on cards"],
    ["navy-800", "ivory", "headings on light"],
    ["navy-500", "ivory", "links on light"],
    ["white", "navy-800", "primary button on light"],
    ["white", "navy-950", "body text on dark"],
    ["white", "navy-900", "body text on dark sections"],
    ["navy-200", "navy-950", "muted text on dark"],
    ["navy-200", "navy-900", "muted text on dark sections"],
    ["gold", "navy-950", "gold text on night sky"],
    ["gold", "navy-800", "gold text on navy"],
    ["navy-950", "gold", "primary button on dark"],
  ])("%s on %s (%s)", (foreground, background) => {
    expect(contrastRatio(colour(foreground), colour(background))).toBeGreaterThanOrEqual(AA_BODY);
  });
});

describe("focus rings are visible (3:1 for UI)", () => {
  it.each([
    ["navy-500", "ivory"],
    ["navy-500", "white"],
    ["gold", "navy-950"],
    ["gold", "navy-800"],
  ])("%s ring on %s", (ring, background) => {
    expect(contrastRatio(colour(ring), colour(background))).toBeGreaterThanOrEqual(AA_LARGE_AND_UI);
  });
});

describe("banned pairs really do fail", () => {
  it("gold text on ivory fails even the large-text minimum", () => {
    expect(contrastRatio(colour("gold"), colour("ivory"))).toBeLessThan(AA_LARGE_AND_UI);
  });
});
