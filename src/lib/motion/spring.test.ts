import { describe, expect, it } from "vitest";
import { springAt, springEase, springLinear, springSettleTime } from "./spring";
import { SPRING } from "./tokens";

describe("springAt", () => {
  it("starts at 0 and comes to rest at 1", () => {
    expect(springAt(SPRING, 0)).toBe(0);
    expect(springAt(SPRING, 3)).toBeCloseTo(1, 6);
  });

  it("overshoots as the brand spring should: about 7.6% (stiffness 300, damping 22)", () => {
    const zeta = SPRING.damping / (2 * Math.sqrt(SPRING.stiffness));
    const expected = Math.exp((-zeta * Math.PI) / Math.sqrt(1 - zeta * zeta));
    let peak = 0;
    for (let t = 0; t < 1; t += 0.0005) peak = Math.max(peak, springAt(SPRING, t));
    expect(peak - 1).toBeCloseTo(expected, 3);
    expect(peak - 1).toBeGreaterThan(0.07);
    expect(peak - 1).toBeLessThan(0.08);
  });

  it("takes mass into account", () => {
    expect(springAt({ ...SPRING, mass: 4 }, 0.1)).toBeLessThan(springAt(SPRING, 0.1));
  });

  it("refuses a spring that does not bounce: badges and buttons use the brand spring only", () => {
    expect(() => springAt({ stiffness: 100, damping: 20 }, 0.1)).toThrow(RangeError);
  });
});

describe("springSettleTime", () => {
  it("is when the spring stays within the tolerance of 1 from then on", () => {
    const settle = springSettleTime(SPRING, 0.001);
    for (let t = settle; t < settle + 1; t += 0.001) expect(Math.abs(springAt(SPRING, t) - 1)).toBeLessThanOrEqual(0.001);
    expect(settle).toBeGreaterThan(0.4);
    expect(settle).toBeLessThan(1);
  });

  it("is longer for a tighter tolerance", () => {
    expect(springSettleTime(SPRING, 0.0001)).toBeGreaterThan(springSettleTime(SPRING, 0.01));
  });
});

describe("springEase", () => {
  it("plays the spring over its settle time as GSAP progress, ending exactly on 1", () => {
    const ease = springEase(SPRING);
    const settle = springSettleTime(SPRING);
    expect(ease(0)).toBe(0);
    expect(ease(0.25)).toBeCloseTo(springAt(SPRING, 0.25 * settle), 9);
    expect(ease(1)).toBe(1);
  });

  it("can be stretched over another duration", () => {
    expect(springEase(SPRING, 2)(0.5)).toBeCloseTo(springAt(SPRING, 1), 9);
  });
});

describe("springLinear", () => {
  const points = (easing: string) => easing.slice("linear(".length, -1).split(", ").map(Number);

  it("plays the spring as a CSS linear() easing, from 0 to exactly 1", () => {
    const easing = springLinear(SPRING);
    expect(easing.startsWith("linear(0, ")).toBe(true);
    const values = points(easing);
    expect(values).toHaveLength(25);
    expect(values.at(-1)).toBe(1);
  });

  it("follows the spring, overshoot included, step by step", () => {
    const values = points(springLinear(SPRING, 10));
    const duration = springSettleTime(SPRING);
    values.slice(0, -1).forEach((value, index) => expect(value).toBeCloseTo(springAt(SPRING, (index / 10) * duration), 3));
    expect(Math.max(...values)).toBeGreaterThan(1);
  });
});
