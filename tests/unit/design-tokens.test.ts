import { describe, expect, it } from "vitest";
import { SCENE_COLOURS } from "@/components/abacus/scene-parts";
import { FINALE_COLOURS } from "@/lib/journey/stardust";
import { CSS_EASE } from "@/lib/motion/css-ease";
import { DURATION, EASE, SPRING } from "@/lib/motion/tokens";
import { codeTableRows, cssVariables, designDoc, section } from "./helpers/read-tokens";

const css = cssVariables();
const HEX = /^#[0-9a-f]{6}$/i;

describe("globals.css matches DESIGN.md", () => {
  const colourRows = codeTableRows(section(2)).filter(([, value]) => HEX.test(value));

  it("finds the core colour table in DESIGN.md", () => {
    expect(colourRows.length).toBeGreaterThanOrEqual(12);
  });

  it.each(colourRows)("defines --color-%s as %s", (name, hex) => {
    expect(css.get(`color-${name}`)?.toLowerCase()).toBe(hex.toLowerCase());
  });

  it.each(Object.entries(SCENE_COLOURS))("paints the 3D abacus with the %s token's colour, %s", (name, hex) => {
    expect(css.get(`color-${name}`)?.toLowerCase()).toBe(hex);
  });

  const finaleTokens = { night: "navy-950", gold: "gold", glow: "gold-soft", red: "red" } as const;

  it("draws the Stars finale in brand colours only", () => {
    expect(Object.keys(FINALE_COLOURS).sort()).toEqual(Object.keys(finaleTokens).sort());
  });

  it.each(Object.entries(finaleTokens))("draws the Stars finale's %s in the %s token's colour", (role, token) => {
    expect(FINALE_COLOURS[role as keyof typeof finaleTokens]).toBe(css.get(`color-${token}`)?.toLowerCase());
  });

  it("defines every stop of the day-to-night journey gradient", () => {
    const gradientLine = section(2)
      .split("\n")
      .find((line) => /#[0-9a-f]{6}.*→/i.test(line));
    const stops = [...(gradientLine ?? "").matchAll(/([a-z0-9-]+) (#[0-9a-f]{6})/gi)];
    expect(stops).toHaveLength(5);
    for (const [, name, hex] of stops) {
      expect(css.get(`color-${name}`)?.toLowerCase(), name).toBe(hex.toLowerCase());
    }
  });

  it("resets Tailwind's default palette so no other hues exist", () => {
    expect(css.get("color-*")).toBe("initial");
  });

  it.each(codeTableRows(section(3)))("defines the --text-%s size as %s", (name, size) => {
    expect(css.get(`text-${name}`)).toBe(size);
  });

  it("uses the coloured soft shadow from DESIGN.md", () => {
    expect(section(4)).toContain(css.get("shadow-soft"));
  });

  it.each(Object.entries(DURATION))("keeps --duration-%s in step with tokens.ts", (name, seconds) => {
    const designRow = codeTableRows(section(6)).find(([token]) => token === name);
    expect(designRow?.[1]).toBe(`${seconds * 1000}ms`);
    expect(css.get(`duration-${name}`)).toBe(`${seconds * 1000}ms`);
  });

  it.each([
    ["ease-out-expo", EASE.outExpo],
    ["ease-in-out", EASE.inOut],
  ] as const)("keeps --%s in step with DESIGN.md and tokens.ts", (name, curve) => {
    const bezier = `cubic-bezier(${curve.join(", ")})`;
    expect(section(6)).toContain(`\`${name}\`: \`${bezier}\``);
    expect(css.get(name)).toBe(bezier);
  });

  it.each([
    ["ease-out-expo", "outExpo"],
    ["ease-in-out", "inOut"],
  ] as const)("gives the Web Animations API --%s as globals.css has it", (name, key) => {
    expect(CSS_EASE[key]).toBe(css.get(name));
  });

  it("uses the spring from DESIGN.md", () => {
    expect(designDoc).toContain(
      `{ type: "${SPRING.type}", stiffness: ${SPRING.stiffness}, damping: ${SPRING.damping} }`,
    );
  });
});
