import { describe, expect, it } from "vitest";
import { sectionMode } from "./publish";

const real = [{}, {}, {}];
const standIns = [{ placeholder: true as const }, { placeholder: true as const }];

describe("sectionMode", () => {
  it("shows a published section of real entries as it is, whatever the build", () => {
    expect(sectionMode(true, false, real)).toBe("published");
    expect(sectionMode(true, true, real)).toBe("published");
  });

  it("shows an unpublished section as a placeholder only where placeholders are allowed", () => {
    expect(sectionMode(false, true, real)).toBe("placeholder");
    expect(sectionMode(false, true, standIns)).toBe("placeholder");
  });

  it("leaves an unpublished section out of a build that does not show placeholders", () => {
    expect(sectionMode(false, false, real)).toBe("hidden");
    expect(sectionMode(false, false, standIns)).toBe("hidden");
  });

  it("keeps a stand-in off the live site even when the section is flagged published", () => {
    expect(sectionMode(true, false, [...real, ...standIns])).toBe("hidden");
    expect(sectionMode(true, false, standIns)).toBe("hidden");
  });

  it("badges a published section that still holds a stand-in, where placeholders are allowed", () => {
    expect(sectionMode(true, true, [...real, ...standIns])).toBe("placeholder");
  });

  it("leaves a section with nothing in it out, published or not", () => {
    expect(sectionMode(true, true, [])).toBe("hidden");
    expect(sectionMode(false, true, [])).toBe("hidden");
  });
});
