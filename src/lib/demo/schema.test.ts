import { describe, expect, it } from "vitest";
import { AGE_BANDS, BEST_TIMES, DEMO_FORM_ERRORS } from "@/content/demo-form";
import { DEMO_FIELDS, FIELD_ERROR_CODES, looksLikeName, normaliseName, parseDemoForm, type DemoFormInput } from "./schema";

const VALID: DemoFormInput = { name: "Asha Rao", phone: "98765 43210", age: "7-8", time: "evening", consent: "yes" };

const errorsOf = (input: Partial<DemoFormInput>) => {
  const result = parseDemoForm({ ...VALID, ...input });
  if (result.ok) throw new Error("expected the form to fail");
  return result.errors;
};

describe("parseDemoForm", () => {
  it("accepts a filled form and gives the stored forms of its values", () => {
    expect(parseDemoForm(VALID)).toEqual({
      ok: true,
      data: { name: "Asha Rao", phone: "+919876543210", age: "7-8", time: "evening", consent: "yes" },
    });
  });

  it("trims a name and makes every run of spaces one", () => {
    const result = parseDemoForm({ ...VALID, name: "  Asha \t  Rao\n" });
    expect(result.ok && result.data.name).toBe("Asha Rao");
  });

  it.each(["लता शर्मा", "லதா கிருஷ்ணன்", "ലത", "Ravi D'Souza", "Anne-Marie", "K. Latha", "Ravi.Inbaraj", "Zoë", "क\u094D\u200Cष Rao", "ಶ್ರೀ\u200D"])(
    "accepts the name %j",
    (name) => {
      expect(parseDemoForm({ ...VALID, name }).ok).toBe(true);
    },
  );

  it.each([
    ["", "missing"],
    ["   ", "missing"],
    ["A", "too-short"],
    ["a".repeat(61), "too-long"],
    ["Asha123", "not-a-name"],
    ["Asha <b>", "not-a-name"],
    ["www.spam.example", "not-a-name"],
    ["https://spam.example", "not-a-name"],
    ["Cheap Loans.com", "not-a-name"],
    ["asha@example", "not-a-name"],
    ["...", "not-a-name"],
    ["Asha ٣", "not-a-name"],
    ["\u0000Asha", "not-a-name"],
    ["\u202EAsha", "not-a-name"],
    ["Asha\u200E", "not-a-name"],
    ["\u200FAsha", "not-a-name"],
    ["Asha\u061C Rao", "not-a-name"],
    ["Asha\uE000", "not-a-name"],
    ["Asha\u0378", "not-a-name"],
    ["=cmd|' /C calc'", "not-a-name"],
    ["+Asha Rao", "not-a-name"],
    ["-Asha Rao", "not-a-name"],
    ["'Asha", "not-a-name"],
  ])("refuses the name %j as %s", (name, code) => {
    expect(errorsOf({ name })).toEqual({ name: code });
  });

  it("accepts a name of exactly 60 characters, counted as the database counts them", () => {
    expect(parseDemoForm({ ...VALID, name: "a".repeat(60) }).ok).toBe(true);
    expect(parseDemoForm({ ...VALID, name: "ல".repeat(60) }).ok).toBe(true);
  });

  it.each([
    ["+91 98765-43210", "+919876543210"],
    ["098765 43210", "+919876543210"],
    ["919876543210", "+919876543210"],
    [" 9876543210 ", "+919876543210"],
  ])("reads the phone %j as %s", (phone, stored) => {
    const result = parseDemoForm({ ...VALID, phone });
    expect(result.ok && result.data.phone).toBe(stored);
  });

  it.each([
    ["", "missing"],
    ["040 2345 6789", "not-indian-mobile"],
    ["987654321", "not-indian-mobile"],
    ["98765432101", "not-indian-mobile"],
    ["98765abcde", "not-indian-mobile"],
    ["+1 415 555 0100", "not-indian-mobile"],
  ])("refuses the phone %j as %s", (phone, code) => {
    expect(errorsOf({ phone })).toEqual({ phone: code });
  });

  it.each(AGE_BANDS.map((band) => band.value))("accepts the age band %s", (age) => {
    expect(parseDemoForm({ ...VALID, age }).ok).toBe(true);
  });

  it.each(["", "7", "14", "4 or younger"])("asks for an age band instead of %j", (age) => {
    expect(errorsOf({ age })).toEqual({ age: "missing" });
  });

  it("treats the best time as optional", () => {
    const result = parseDemoForm({ ...VALID, time: "" });
    expect(result.ok && result.data.time).toBeNull();
  });

  it.each(BEST_TIMES.map((time) => time.value))("accepts the best time %s", (time) => {
    const result = parseDemoForm({ ...VALID, time });
    expect(result.ok && result.data.time).toBe(time);
  });

  it("refuses a time that is not one of the four", () => {
    expect(errorsOf({ time: "night" })).toEqual({ time: "not-a-choice" });
  });

  it.each(["", "on", "true", "YES"])("needs the consent box ticked, not %j", (consent) => {
    expect(errorsOf({ consent })).toEqual({ consent: "missing" });
  });

  it("names every field that needs a look, each with its first problem", () => {
    expect(parseDemoForm({ name: "", phone: "", age: "", time: "x", consent: "" })).toEqual({
      ok: false,
      errors: { name: "missing", phone: "missing", age: "missing", time: "not-a-choice", consent: "missing" },
    });
  });

  it("calls a value that is not text at all missing", () => {
    expect(errorsOf({ name: 42 as unknown as string })).toEqual({ name: "missing" });
  });

  it("refuses a value that is not text in every field, as the zod schema it replaced did", () => {
    const notText = [42, null, undefined, ["7-8"], { value: "yes" }, true];
    for (const value of notText) {
      const all = { name: value, phone: value, age: value, time: value, consent: value } as unknown as DemoFormInput;
      expect(parseDemoForm(all)).toEqual({
        ok: false,
        errors: { name: "missing", phone: "missing", age: "missing", time: "not-a-choice", consent: "missing" },
      });
    }
  });
});

describe("the schema's helpers", () => {
  it("normalises a name's Unicode form, so the same letters are stored the same way", () => {
    expect(normaliseName("Zoe\u0308")).toBe("Zoë");
  });

  it("wants a letter in a name", () => {
    expect(looksLikeName("- '")).toBe(false);
    expect(looksLikeName("Om")).toBe(true);
  });
});

describe("the honeypot", () => {
  it("has a name no browser or password manager fills on its own", () => {
    expect(DEMO_FIELDS.honeypot).not.toMatch(/name|mail|phone|tel|url|web|site|address|company|organi[sz]ation|city|zip|postal/i);
    expect(Object.values(DEMO_FIELDS).filter((name) => name === DEMO_FIELDS.honeypot)).toHaveLength(1);
  });
});

describe("the error words (src/content/demo-form.ts)", () => {
  it("has words for every code each field can give, and none for a code it cannot", () => {
    for (const [field, codes] of Object.entries(FIELD_ERROR_CODES)) {
      expect(Object.keys(DEMO_FORM_ERRORS[field as keyof typeof DEMO_FORM_ERRORS]).sort(), field).toEqual([...codes].sort());
    }
  });
});
