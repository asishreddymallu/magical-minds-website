import { describe, expect, it } from "vitest";
import { formatNumber, formatSum, parseAnswer, resultChoices } from "./answer";

describe("parseAnswer", () => {
  it.each([
    ["26", 26],
    [" 26 ", 26],
    ["007", 7],
    ["1,23,456", 123_456],
    ["123,456", 123_456],
    ["1 234", 1234],
    ["1\u00a0234", 1234],
    ["1\u202f234", 1234],
    ["２６", 26],
    ["2６", 26],
    ["１，２３４", 1234],
    ["२६", 26],
    ["१,२३,४५६", 123_456],
    ["౨౬", 26],
    ["٢٦", 26],
    ["۱٬۲۳۴", 1234],
    ["2६", 26],
    ["2\u200b6", 26],
    ["\ufeff26", 26],
    ["2\u200d6", 26],
  ])("reads %j as %i", (text, value) => {
    expect(parseAnswer(text)).toEqual({ kind: "number", value });
  });

  // Each set's ten digits in order, 0 to 9: "0123456789" is 123456789.
  it.each([
    ["Arabic-Indic", 0x0660],
    ["Urdu", 0x06f0],
    ["Devanagari", 0x0966],
    ["Bengali", 0x09e6],
    ["Gurmukhi", 0x0a66],
    ["Gujarati", 0x0ae6],
    ["Odia", 0x0b66],
    ["Tamil", 0x0be6],
    ["Telugu", 0x0c66],
    ["Kannada", 0x0ce6],
    ["Malayalam", 0x0d66],
  ])("reads all ten %s digits", (_script, zero) => {
    const digits = Array.from({ length: 10 }, (_, digit) => String.fromCodePoint(zero + digit)).join("");
    expect(parseAnswer(digits)).toEqual({ kind: "number", value: 123_456_789 });
  });

  it.each(["", "   ", ",", " , ", "\u200b"])("calls %j empty", (text) => {
    expect(parseAnswer(text)).toEqual({ kind: "empty" });
  });

  it.each(["26.0", "-26", "+26", "abc", "2 6 x", "½", "1e3", "२६.०", "२६०ab", "\u0bf0"])("calls %j invalid, not wrong", (text) => {
    expect(parseAnswer(text)).toEqual({ kind: "invalid" });
  });
});

describe("formatNumber and formatSum", () => {
  it("group digits the Indian way", () => {
    expect(formatNumber(26)).toBe("26");
    expect(formatNumber(1234)).toBe("1,234");
    expect(formatNumber(123_456)).toBe("1,23,456");
  });

  it("write the whole sum", () => {
    expect(formatSum([4, 7, 2, 8, 5])).toBe("4 + 7 + 2 + 8 + 5 = 26");
    expect(formatSum([47, 12, 85])).toBe("47 + 12 + 85 = 144");
  });
});

describe("resultChoices", () => {
  it("offers the next level after a right answer, then playing again", () => {
    expect(resultChoices(true, true)).toEqual(["next", "again"]);
  });

  it("offers trying again after a wrong answer, with the next level all the same", () => {
    expect(resultChoices(false, true)).toEqual(["again", "next"]);
  });

  it("offers a change of speed after the last level, right or wrong", () => {
    expect(resultChoices(true, false)).toEqual(["again", "settings"]);
    expect(resultChoices(false, false)).toEqual(["again", "settings"]);
  });
});
