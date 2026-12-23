import { describe, expect, it } from "vitest";
import { firstNameOf } from "./first-name";

describe("firstNameOf", () => {
  it.each([
    ["Asha Rao", "Asha"],
    ["K. Latha", "Latha"],
    ["Smt. Latha Kumari", "Latha"],
    ["Mrs Priya", "Priya"],
    ["DR Ravi", "Ravi"],
    ["लता शर्मा", "लता"],
    ["லதா", "லதா"],
    ["Ravi D'Souza", "Ravi"],
    ["- Ravi", "Ravi"],
  ])("greets %j as %j", (name, first) => {
    expect(firstNameOf(name)).toBe(first);
  });

  it("uses the whole name when every word is an initial or a title", () => {
    expect(firstNameOf("A. K.")).toBe("A. K.");
    expect(firstNameOf("Mr K")).toBe("Mr K");
  });

  it("keeps a long first name to 30 characters", () => {
    expect(firstNameOf(`${"a".repeat(40)} Rao`)).toBe("a".repeat(30));
  });
});
