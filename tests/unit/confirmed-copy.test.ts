import { describe, expect, it } from "vitest";
import { ABOUT_CLASSES } from "@/content/about";
import { COMPETITION_CATEGORIES, COMPETITION_PATH, COMPETITION_STOPS } from "@/content/competitions";
import { JOURNEY_END } from "@/content/journey";
import { PAGES } from "@/content/pages";
import { PROGRAMS_FORMAT, PROGRAMS_LEVELS_SECTION } from "@/content/programs";
import { CONTACT_CHANNELS_SECTION, CONTACT_DEMO_SLOT, CONTACT_STUDENTS_SECTION } from "@/content/contact";
import { FAQ_GROUPS, FAQ_STILL_WONDERING } from "@/content/faq";
import { GALLERY_PAGE_SECTION } from "@/content/gallery";
import { LIGHTBOX } from "@/content/lightbox";
import { AGE_BANDS, BEST_TIMES, CONSENT_BOX, DEMO_FORM_ERRORS, DEMO_FORM_FIELDS, DEMO_FORM_OUTCOMES, DEMO_FORM_SUMMARY, DEMO_FORM_WHATSAPP } from "@/content/demo-form";
import { NAME_LIMITS } from "@/lib/demo/schema";
import { UNCONFIRMED } from "./helpers/unconfirmed";

/**
 * The words that reach production on About, Programs and Competitions with nothing published (docs/PLAN.md,
 * Phase 7b). The publish gate cannot hold plain copy back, so this is the other half of the trust rule:
 * what the academy has confirmed is that Latha runs it and is its only teacher; classes are online, twice a
 * week, in numbered batches; there are eight levels; the competitions are the academy's own, across
 * batches, in Senior and Junior categories, with practice papers and extra classes for registered
 * students and an offline exam. A sentence that says more than that (a number, "live", "small batches",
 * "every child", a credential) is a claim nobody has checked.
 */
const PRODUCTION_WORDS: Record<string, string> = {
  "about page": [PAGES.about.description, PAGES.about.headline, PAGES.about.intro].join(" "),
  "programs page": [PAGES.programs.description, PAGES.programs.headline, PAGES.programs.intro].join(" "),
  "competitions page": [PAGES.competitions.description, PAGES.competitions.headline, PAGES.competitions.intro].join(" "),
  "how classes run": [ABOUT_CLASSES.eyebrow, ABOUT_CLASSES.headingStart, ABOUT_CLASSES.headingMarked, ...ABOUT_CLASSES.body, ABOUT_CLASSES.levelsLink.label].join(" "),
  "the levels section": [PROGRAMS_LEVELS_SECTION.eyebrow, PROGRAMS_LEVELS_SECTION.headingStart, PROGRAMS_LEVELS_SECTION.headingMarked, PROGRAMS_LEVELS_SECTION.sumLabel].join(" "),
  "class format": [PROGRAMS_FORMAT.eyebrow, PROGRAMS_FORMAT.heading, PROGRAMS_FORMAT.body, JOURNEY_END.body].join(" "),
  "how a competition goes": [COMPETITION_PATH.eyebrow, COMPETITION_PATH.headingStart, COMPETITION_PATH.headingMarked, ...COMPETITION_STOPS.flatMap((stop) => [stop.title, stop.text])].join(" "),
  "the categories": [COMPETITION_CATEGORIES.eyebrow, COMPETITION_CATEGORIES.heading, COMPETITION_CATEGORIES.body].join(" "),
  "contact page": [PAGES.contact.description, PAGES.contact.headline, PAGES.contact.intro].join(" "),
  "the booking slot": Object.values(CONTACT_DEMO_SLOT).join(" "),
  "the channels' labels": Object.values(CONTACT_CHANNELS_SECTION).join(" "),
  "the students' section": Object.values(CONTACT_STUDENTS_SECTION).join(" "),
  "faq page": [PAGES.faq.description, PAGES.faq.headline, PAGES.faq.intro, PAGES.faq.stubIntro].join(" "),
  "still wondering": [FAQ_STILL_WONDERING.eyebrow, FAQ_STILL_WONDERING.headingStart, FAQ_STILL_WONDERING.headingMarked, FAQ_STILL_WONDERING.withWhatsApp, FAQ_STILL_WONDERING.withoutWhatsApp].join(" "),
  "gallery page": [PAGES.gallery.description, PAGES.gallery.headline, PAGES.gallery.intro, PAGES.gallery.stubIntro].join(" "),
  "the photos and their viewer": [...Object.values(GALLERY_PAGE_SECTION), ...Object.values(LIGHTBOX)].join(" "),
};

/** Every string in a nested object of words. */
const wordsOf = (value: unknown): string[] =>
  typeof value === "string" ? [value] : value && typeof value === "object" ? Object.values(value).flatMap(wordsOf) : [];

/**
 * The booking form's words (Phase 8). A few trip a rule without making a claim, so each skips only that
 * rule: the age bands (D36, provisional) and the limits a mobile number and a name must keep are the form's
 * own rules, and "Best time to reach you" (the plan's label) asks for the parent's time, not a superlative.
 */
const FORM_WORDS = [...wordsOf({ DEMO_FORM_FIELDS, DEMO_FORM_ERRORS, DEMO_FORM_OUTCOMES, DEMO_FORM_SUMMARY, DEMO_FORM_WHATSAPP, CONSENT_BOX }), ...wordsOf([AGE_BANDS, BEST_TIMES].flat().map(({ label }) => label))];
const FORM_EXCEPTIONS: ReadonlyArray<readonly [words: string, rule: string]> = [
  ...AGE_BANDS.map(({ label }) => [label, "a number"] as const),
  [DEMO_FORM_FIELDS.phone.hint, "a number"],
  [DEMO_FORM_ERRORS.phone["not-indian-mobile"], "a number"],
  [DEMO_FORM_ERRORS.name["too-long"], "a number"],
  [DEMO_FORM_FIELDS.time.legend, "a guarantee or a superlative"],
];
const isException = (words: string, rule: string) => FORM_EXCEPTIONS.some(([exempt, exemptRule]) => exempt === words && exemptRule === rule);

describe("the booking form's words (Phase 8)", () => {
  it("claim nothing the academy has not confirmed", () => {
    expect(FORM_WORDS.length).toBeGreaterThan(25);
    for (const words of FORM_WORDS) {
      for (const [what, pattern] of UNCONFIRMED) if (!isException(words, what)) expect(words, what).not.toMatch(pattern);
    }
  });

  it("skips a rule only where the words would trip it, so no exception outlives its words", () => {
    for (const [words, rule] of FORM_EXCEPTIONS) {
      const found = UNCONFIRMED.find(([name]) => name === rule);
      expect(found, rule).toBeDefined();
      expect(words, rule).toMatch(found?.[1] ?? /$^/);
    }
  });

  it("state only the form's own rules in numbers", () => {
    expect(AGE_BANDS.map(({ label }) => label).every((label) => /^\d{1,2} (to \d{1,2}|or younger|or older)$/.test(label))).toBe(true);
    expect(DEMO_FORM_FIELDS.phone.hint).toMatch(/^10 digits\. [^\d]*$/);
    expect(DEMO_FORM_ERRORS.phone["not-indian-mobile"].match(/\d+/g)).toEqual(["10"]);
    expect(DEMO_FORM_ERRORS.name["too-long"].match(/\d+/g)).toEqual([String(NAME_LIMITS.max)]);
  });
});

describe("the confirmed words on About, Programs, Competitions, Contact, the FAQ and the Gallery", () => {
  it.each(Object.entries(PRODUCTION_WORDS))("%s claims nothing the academy has not confirmed", (_name, words) => {
    expect(words.length).toBeGreaterThan(0);
    for (const [what, pattern] of UNCONFIRMED) expect(words, what).not.toMatch(pattern);
  });

  it("keeps each confirmed fact it restates, so a rewrite cannot quietly drop one", () => {
    expect(PRODUCTION_WORDS["how classes run"]).toMatch(/online, twice a week/);
    expect(PRODUCTION_WORDS["how classes run"]).toMatch(/numbered batches/);
    expect(PRODUCTION_WORDS["how classes run"]).toMatch(/Latha teaches every one of them herself/);
    expect(PRODUCTION_WORDS["how a competition goes"]).toMatch(/Registered students get practice papers/);
    expect(PRODUCTION_WORDS["how a competition goes"]).toMatch(/Registered students get extra classes/);
    expect(PRODUCTION_WORDS["how a competition goes"]).toMatch(/held offline/);
    expect(PRODUCTION_WORDS["the categories"]).toMatch(/Senior and Junior/);
    expect(PRODUCTION_WORDS["competitions page"]).toMatch(/across our batches/);
  });

  it("holds the FAQ's drafted answers to the same list before the academy signs them off (D31)", () => {
    const drafts = FAQ_GROUPS.flatMap(({ questions }) => questions).filter((entry) => !entry.needsFacts);

    expect(drafts.length).toBeGreaterThan(5);
    for (const { id, question, answer } of drafts) {
      for (const [what, pattern] of UNCONFIRMED) expect(`${question} ${answer}`, `${id}: ${what}`).not.toMatch(pattern);
    }
  });

  it("keeps the booking slot's own words: WhatsApp when published, an honest line when not", () => {
    expect(CONTACT_DEMO_SLOT.whatsAppLabel).toBe("Message us on WhatsApp to book a free demo");
    expect(CONTACT_DEMO_SLOT.fallback).toMatch(/not open yet/);
    expect(CONTACT_DEMO_SLOT.fallbackWithChannels).toMatch(/not open yet/);
  });

  it("the deny-list itself catches the claims it names", () => {
    const rule = (what: string): RegExp => {
      const found = UNCONFIRMED.find(([name]) => name === what);
      if (!found) throw new Error(`No deny-list rule named "${what}".`);
      return found[1];
    };
    for (const [sample, what] of [
      ["Classes of 5 children", "a number"],
      ["live online classes", "'live' classes"],
      ["small batches", "small batches or groups"],
      ["every child competes", "a universal claim about every student or child"],
      ["every student registers", "a universal claim about every student or child"],
      ["held across every batch", "a universal claim about every batch"],
      ["Students from all our batches", "a universal claim about every batch"],
      ["each batch competes", "a universal claim about every batch"],
      ["Your child moves up one level at a time", "a claim about how a child moves between levels"],
      ["One level at a time, to the stars", "a claim about how a child moves between levels"],
      ["learning level by level", "a claim about how a child moves between levels"],
      ["certified teacher", "a credential"],
      ["ten years teaching", "experience or years"],
    ] as const) {
      expect(sample, what).toMatch(rule(what));
    }
    expect("numbered batches, across our batches").not.toMatch(rule("a universal claim about every batch"));
    expect("Eight levels, from Starters to the stars").not.toMatch(rule("a claim about how a child moves between levels"));
  });
});
