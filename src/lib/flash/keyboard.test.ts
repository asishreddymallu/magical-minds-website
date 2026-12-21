import { describe, expect, it } from "vitest";
import { KEYBOARD_MARGIN, scrollAboveKeyboard, type KeyboardView } from "./keyboard";

/** A phone with the keyboard open: 300 px of page visible under an 80 px header. */
const OPEN: KeyboardView = { visibleTop: 80, visibleBottom: 380, keepTop: 120, fieldBottom: 300 };

describe("scrollAboveKeyboard", () => {
  it("stays put when the field and the display are both in view", () => {
    expect(scrollAboveKeyboard(OPEN)).toBe(0);
  });

  it("brings a field under the keyboard up to just above it", () => {
    expect(scrollAboveKeyboard({ ...OPEN, keepTop: 300, fieldBottom: 500 })).toBe(500 + KEYBOARD_MARGIN - 380);
  });

  it("puts the field first, even when the display then leaves the top", () => {
    expect(scrollAboveKeyboard({ ...OPEN, keepTop: 100, fieldBottom: 600 })).toBe(600 + KEYBOARD_MARGIN - 380);
  });

  it("scrolls up to show the display when there is room under the field", () => {
    expect(scrollAboveKeyboard({ ...OPEN, keepTop: 40, fieldBottom: 200 })).toBe(-(80 + KEYBOARD_MARGIN - 40));
  });

  it("scrolls up only as far as the field allows", () => {
    expect(scrollAboveKeyboard({ ...OPEN, keepTop: -200, fieldBottom: 330 })).toBe(330 + KEYBOARD_MARGIN - 380);
  });

  it("stays put with the field exactly at the margin, whatever is above", () => {
    expect(Object.is(scrollAboveKeyboard({ ...OPEN, keepTop: -200, fieldBottom: 380 - KEYBOARD_MARGIN }), 0)).toBe(true);
  });

  it("takes another margin", () => {
    expect(scrollAboveKeyboard({ ...OPEN, keepTop: 300, fieldBottom: 400 }, 0)).toBe(20);
  });
});
