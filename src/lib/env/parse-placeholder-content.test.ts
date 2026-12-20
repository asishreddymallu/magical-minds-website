import { describe, expect, it } from "vitest";
import { showPlaceholderContent } from "./parse-placeholder-content";

describe("showPlaceholderContent", () => {
  it("shows placeholders in development and in tests, with no flag", () => {
    expect(showPlaceholderContent({ nodeEnv: "development" })).toBe(true);
    expect(showPlaceholderContent({ nodeEnv: "test" })).toBe(true);
    expect(showPlaceholderContent({ nodeEnv: undefined })).toBe(true);
  });

  it("hides them in a plain production build", () => {
    expect(showPlaceholderContent({ nodeEnv: "production" })).toBe(false);
    expect(showPlaceholderContent({ nodeEnv: "production", flag: "" })).toBe(false);
  });

  it("shows them in a production build made with PLACEHOLDER_CONTENT=show (the e2e gate)", () => {
    expect(showPlaceholderContent({ nodeEnv: "production", flag: "show" })).toBe(true);
  });

  it("refuses the flag on a production deployment, so placeholders can never ship by accident", () => {
    expect(() => showPlaceholderContent({ nodeEnv: "production", flag: "show", production: true })).toThrow(
      /PLACEHOLDER_CONTENT.*production/,
    );
  });

  it("allows a production deployment without the flag", () => {
    expect(showPlaceholderContent({ nodeEnv: "production", production: true })).toBe(false);
  });

  it("still allows the flag on a preview deployment", () => {
    expect(showPlaceholderContent({ nodeEnv: "production", flag: "show", production: false })).toBe(true);
  });

  it("names a value it does not know instead of quietly hiding the content", () => {
    expect(() => showPlaceholderContent({ nodeEnv: "production", flag: "true" })).toThrow(/PLACEHOLDER_CONTENT.*"show"/);
  });
});
