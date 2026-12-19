import { describe, expect, it } from "vitest";
import { isActivePath, isInternalPath } from "./links";

describe("isInternalPath", () => {
  it.each(["/", "/about", "/programs?level=1", "/contact#form"])("treats %s as an app route", (href) => {
    expect(isInternalPath(href)).toBe(true);
  });

  it.each([
    "https://example.com/login",
    "http://localhost:3000/login",
    "//example.com/login",
    "mailto:hello@example.com",
    "tel:+910000000000",
    "#stars",
    "",
  ])("does not treat %s as an app route", (href) => {
    expect(isInternalPath(href)).toBe(false);
  });
});

describe("isActivePath", () => {
  it("matches the home link only on the home page", () => {
    expect(isActivePath("/", "/")).toBe(true);
    expect(isActivePath("/about", "/")).toBe(false);
  });

  it("matches an inner link on its own page", () => {
    expect(isActivePath("/about", "/about")).toBe(true);
  });

  it("matches an inner link on pages nested under it", () => {
    expect(isActivePath("/programs/starters", "/programs")).toBe(true);
  });

  it("does not match a different route that merely shares a prefix", () => {
    expect(isActivePath("/programs-extra", "/programs")).toBe(false);
    expect(isActivePath("/about", "/programs")).toBe(false);
  });

  it("ignores a trailing slash", () => {
    expect(isActivePath("/about/", "/about")).toBe(true);
  });
});
