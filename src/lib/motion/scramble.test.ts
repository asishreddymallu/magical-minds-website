import { describe, expect, it } from "vitest";
import { scrambleFrame } from "./scramble";

const always = (value: number) => () => value;

describe("scrambleFrame", () => {
  const target = "12,34,567";
  const settleAt = [0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8];

  it("shows random digits before anything settles, keeping the separators", () => {
    expect(scrambleFrame(target, 0, settleAt, always(0.5))).toBe("55,55,555");
  });

  it("lands each digit at its own settle time", () => {
    // 1, 2 and 3 have settled by 0.45s; the 4 settles at 0.5s.
    expect(scrambleFrame(target, 0.45, settleAt, always(0))).toBe("12,30,000");
  });

  it("shows the target once every digit has settled", () => {
    expect(scrambleFrame(target, 0.8, settleAt, Math.random)).toBe(target);
    expect(scrambleFrame(target, 5, settleAt, Math.random)).toBe(target);
  });

  it("keeps the same length in every frame, so tabular digits never reflow", () => {
    for (let elapsed = 0; elapsed <= 1; elapsed += 0.05) {
      expect(scrambleFrame(target, elapsed, settleAt, Math.random)).toHaveLength(target.length);
    }
  });

  it("only ever draws the digits 0 to 9, even at the top of the random range", () => {
    expect(scrambleFrame("88", 0, [1, 1], always(0.999_999))).toBe("99");
  });

  it("rejects settle times that do not match the digits", () => {
    expect(() => scrambleFrame("627", 0, [1, 1], Math.random)).toThrow(RangeError);
  });
});
