import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { contrastRatio, mixHex } from "./helpers/contrast";
import { cssVariables, globalsCss } from "./helpers/read-tokens";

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

  it("navy-100 on ivory is too faint for text: it is decorative only", () => {
    expect(contrastRatio(colour("navy-100"), colour("ivory"))).toBeLessThan(AA_LARGE_AND_UI);
  });
});

describe("the hero lettering stays a texture (DESIGN.md §2, navy-100)", () => {
  it.each([
    ["navy-800", "headings"],
    ["ink", "body text"],
  ])("%s %s stay readable where they cross it", (foreground) => {
    expect(contrastRatio(colour(foreground), colour("navy-100"))).toBeGreaterThanOrEqual(AA_BODY);
  });

  it("is still visible on ivory, unlike navy-50", () => {
    expect(contrastRatio(colour("navy-100"), colour("ivory"))).toBeGreaterThan(
      contrastRatio(colour("navy-50"), colour("ivory")),
    );
  });
});

describe("mixHex", () => {
  it("returns the top colour at full opacity and the bottom colour at none", () => {
    expect(mixHex("#ffffff", "#000000", 1)).toBe("#ffffff");
    expect(mixHex("#ffffff", "#000000", 0)).toBe("#000000");
  });

  it("mixes per channel in sRGB, like color-mix", () => {
    expect(mixHex("#ffffff", "#000000", 0.5)).toBe("#808080");
    expect(mixHex("#ff0000", "#0000ff", 0.25)).toBe("#4000bf");
  });

  it("rejects values that are not 6-digit hex", () => {
    expect(() => mixHex("white", "#000000", 0.5)).toThrow(/hex/);
  });
});

describe("the navbar tagline stays readable on the pill (DESIGN.md §2)", () => {
  /** The glass pill is ivory at this opacity (globals.css, `.navbar-glass`), so the page shows through. */
  const glassAlpha = (() => {
    const match = /--color-ivory\)\s+(\d+)%\s*,\s*transparent/.exec(globalsCss);
    if (!match) throw new Error("globals.css no longer mixes the glass pill from --color-ivory");
    return Number(match[1]) / 100;
  })();

  /** The colour Logo.tsx gives the tagline on a light background, read from the source so they cannot drift. */
  const taglineToken = (() => {
    const source = readFileSync(new URL("../../src/components/layout/Logo.tsx", import.meta.url), "utf8");
    const match = /dark \? "text-navy-200" : "text-(navy-\d+)"/.exec(source);
    if (!match) throw new Error("Logo.tsx no longer sets a light-tone tagline colour");
    return match[1];
  })();

  /** Every background the page can put behind the navbar. The pill is darkest over the darkest one. */
  const BACKDROPS = ["ivory", "white", "navy-50", "navy-800", "navy-900", "navy-950"] as const;

  it("uses navy-700 or darker (navy-500 is too light over the dark sections)", () => {
    expect(["navy-700", "navy-800", "navy-900", "navy-950"]).toContain(taglineToken);
  });

  it.each(BACKDROPS)("passes 4.5:1 on the frosted pill over %s", (backdrop) => {
    const pill = mixHex(colour("ivory"), colour(backdrop), glassAlpha);
    expect(contrastRatio(colour(taglineToken), pill)).toBeGreaterThanOrEqual(AA_BODY);
  });

  it("passes 4.5:1 on the solid pill used on low-end devices", () => {
    expect(contrastRatio(colour(taglineToken), colour("ivory"))).toBeGreaterThanOrEqual(AA_BODY);
  });

  it("is a real check: the old navy-500 failed over the darkest section", () => {
    const pill = mixHex(colour("ivory"), colour("navy-950"), glassAlpha);
    expect(contrastRatio(colour("navy-500"), pill)).toBeLessThan(AA_BODY);
  });
});
