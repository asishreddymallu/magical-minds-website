import { describe, expect, it } from "vitest";
import { cx } from "./cx";

describe("cx", () => {
  it("joins class names with single spaces", () => {
    expect(cx("a", "b", "c")).toBe("a b c");
  });

  it("drops false, null, undefined and empty strings", () => {
    expect(cx("a", false, null, undefined, "", "b")).toBe("a b");
  });

  it("supports conditional classes written as `condition && name`", () => {
    const active = true;
    const hidden = false;
    expect(cx("base", active && "is-active", hidden && "is-hidden")).toBe("base is-active");
  });

  it("returns an empty string when nothing is left", () => {
    expect(cx(false, null, undefined)).toBe("");
  });
});
