import { describe, expect, it } from "vitest";
import { abacusSummary, formatAbacusValue, rodLabel, rodValueText } from "./labels";

describe("formatAbacusValue", () => {
  it.each([
    [0, "0"],
    [627, "627"],
    [1_234, "1,234"],
    [12_34_567, "12,34,567"],
    [99_99_99_999, "99,99,99,999"],
  ])("writes %s with Indian digit grouping as %s", (value, text) => {
    expect(formatAbacusValue(value)).toBe(text);
  });
});

describe("rodLabel", () => {
  it("names each rod after its place, counting from the units rod on the right", () => {
    expect(rodLabel(8, 9)).toBe("Ones rod");
    expect(rodLabel(6, 9)).toBe("Hundreds rod");
    expect(rodLabel(3, 9)).toBe("Lakhs rod");
    expect(rodLabel(0, 9)).toBe("Ten crores rod");
    expect(rodLabel(0, 5)).toBe("Ten thousands rod");
  });

  it("rejects places the names do not reach", () => {
    expect(() => rodLabel(0, 10)).toThrow(RangeError);
  });
});

describe("rodValueText", () => {
  it("reads a rod's digit with its place, singular for 1", () => {
    expect(rodValueText(6, 6, 9)).toBe("6 hundreds");
    expect(rodValueText(1, 6, 9)).toBe("1 hundred");
    expect(rodValueText(0, 8, 9)).toBe("0 ones");
    expect(rodValueText(1, 8, 9)).toBe("1 one");
    expect(rodValueText(2, 3, 9)).toBe("2 lakhs");
  });
});

describe("abacusSummary", () => {
  it("says what the abacus shows", () => {
    expect(abacusSummary(12_34_567)).toBe("Abacus shows 12,34,567");
  });
});
