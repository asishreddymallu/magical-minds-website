import { describe, expect, it } from "vitest";
import { ABOUT_CLASSES } from "@/content/about";
import { COMPETITION_CATEGORIES, COMPETITION_PATH, COMPETITION_STOPS } from "@/content/competitions";
import { JOURNEY_END } from "@/content/journey";
import { PAGES } from "@/content/pages";
import { PROGRAMS_FORMAT, PROGRAMS_LEVELS_SECTION } from "@/content/programs";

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
};

/** What an unconfirmed claim looks like in this academy's words. */
const UNCONFIRMED: [string, RegExp][] = [
  ["a number", /\d/],
  ["'live' classes", /\blive\b/i],
  ["small batches or groups", /\bsmall\b/i],
  ["a universal claim about every student or child", /\bevery (student|child|learner|kid)\b/i],
  ["a universal claim about every batch", /\b(every|all|each)( of)?( our| the)? batch(es)?\b/i],
  ["a credential", /certif|qualif|trained|accredit/i],
  ["experience or years", /experienc|\byears?\b/i],
  ["a guarantee or a superlative", /guarantee|\bbest\b|\bleading\b|\btop\b|#1/i],
  ["personal or one-to-one attention", /personal|one-on-one|one-to-one|individual/i],
  ["a price", /\bfees?\b|\bprice|\bcost|₹|\brs\b/i],
];

describe("the confirmed words on About, Programs and Competitions", () => {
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
      ["certified teacher", "a credential"],
      ["ten years teaching", "experience or years"],
    ] as const) {
      expect(sample, what).toMatch(rule(what));
    }
    expect("numbered batches, across our batches").not.toMatch(rule("a universal claim about every batch"));
  });
});
