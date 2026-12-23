import { describe, expect, it } from "vitest";
import { avifOf, keyStep, photoCount, SWIPE_DOMINANCE, SWIPE_MIN_PX, swipeStep, wrapIndex } from "./lightbox";

describe("wrapIndex", () => {
  it("steps on and back inside the gallery", () => {
    expect(wrapIndex(2, 1, 12)).toBe(3);
    expect(wrapIndex(2, -1, 12)).toBe(1);
    expect(wrapIndex(5, 0, 12)).toBe(5);
  });

  it("goes round the ends: on from the last is the first, back from the first is the last", () => {
    expect(wrapIndex(11, 1, 12)).toBe(0);
    expect(wrapIndex(0, -1, 12)).toBe(11);
  });

  it("stays on a gallery of one photo", () => {
    expect(wrapIndex(0, 1, 1)).toBe(0);
    expect(wrapIndex(0, -1, 1)).toBe(0);
  });

  it("refuses an empty gallery", () => {
    expect(() => wrapIndex(0, 1, 0)).toThrow(RangeError);
  });
});

describe("swipeStep", () => {
  it("turns a swipe to the left into the next photo, and to the right into the previous one", () => {
    expect(swipeStep(-120, 10)).toBe(1);
    expect(swipeStep(120, -10)).toBe(-1);
  });

  it("counts a swipe from the threshold on, and ignores one short of it", () => {
    expect(swipeStep(-SWIPE_MIN_PX, 0)).toBe(1);
    expect(swipeStep(SWIPE_MIN_PX, 0)).toBe(-1);
    expect(swipeStep(-(SWIPE_MIN_PX - 1), 0)).toBe(0);
    expect(swipeStep(SWIPE_MIN_PX - 1, 0)).toBe(0);
  });

  it("ignores a finger that moves mostly up or down, however far it travels sideways", () => {
    expect(swipeStep(-80, 300)).toBe(0);
    expect(swipeStep(80, -300)).toBe(0);
    expect(swipeStep(0, -400)).toBe(0);
  });

  it("needs the sideways travel to beat the vertical by SWIPE_DOMINANCE", () => {
    expect(swipeStep(-90, 90 / SWIPE_DOMINANCE)).toBe(1);
    expect(swipeStep(-90, 90 / SWIPE_DOMINANCE + 1)).toBe(0);
  });

  it("does nothing on a tap", () => {
    expect(swipeStep(0, 0)).toBe(0);
  });
});

describe("keyStep", () => {
  it("steps with the arrow keys", () => {
    expect(keyStep("ArrowRight")).toBe(1);
    expect(keyStep("ArrowLeft")).toBe(-1);
  });

  it("leaves every other key to the browser", () => {
    for (const key of ["ArrowUp", "ArrowDown", "Enter", " ", "Tab", "Escape", "Home", "End"]) expect(keyStep(key), key).toBe(0);
  });
});

describe("photoCount", () => {
  it("counts from one, in the content's words", () => {
    expect(photoCount(0, 12, "of")).toBe("1 of 12");
    expect(photoCount(2, 12, "of")).toBe("3 of 12");
    expect(photoCount(11, 12, "of")).toBe("12 of 12");
  });
});

describe("avifOf", () => {
  it("names the AVIF written beside a WebP", () => {
    expect(avifOf("/images/gallery/placeholder-1-xl.webp")).toBe("/images/gallery/placeholder-1-xl.avif");
    expect(avifOf("https://example.org/images/gallery/class-3-xl.webp")).toBe("https://example.org/images/gallery/class-3-xl.avif");
  });

  it("refuses anything that is not a WebP", () => {
    expect(() => avifOf("/images/gallery/placeholder-1-xl.jpg")).toThrow(/Not an encoded WebP/);
  });
});
