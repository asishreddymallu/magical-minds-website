import { describe, expect, it } from "vitest";
import { isMonth } from "@/lib/content/format-month";
import { LEVELS } from "./levels";
import { CAROUSEL_MIN, TESTIMONIALS } from "./testimonials";

describe("testimonials content", () => {
  it("is not published until the academy supplies real testimonials", () => {
    expect(TESTIMONIALS.published).toBe(false);
  });

  it("holds enough placeholders to try the carousel", () => {
    expect(TESTIMONIALS.items.length).toBeGreaterThanOrEqual(CAROUSEL_MIN);
  });

  it("carries written consent, a name and a date on every entry", () => {
    for (const testimonial of TESTIMONIALS.items) {
      expect(testimonial.consent, testimonial.quote).toBe("written");
      expect(testimonial.name.length, testimonial.quote).toBeGreaterThan(0);
      expect(isMonth(testimonial.date), testimonial.quote).toBe(true);
    }
  });

  it("names a real level of the Journey when it names one", () => {
    const names = LEVELS.map((level) => level.name);
    for (const testimonial of TESTIMONIALS.items) {
      if (testimonial.level) expect(names).toContain(testimonial.level);
    }
  });

  it("never repeats a quote, which the cards use as their key", () => {
    const quotes = TESTIMONIALS.items.map((testimonial) => testimonial.quote);
    expect(new Set(quotes).size).toBe(quotes.length);
  });

  it("never publishes a placeholder", () => {
    if (!TESTIMONIALS.published) return;
    expect(TESTIMONIALS.items.filter((testimonial) => testimonial.placeholder)).toEqual([]);
  });

  it("marks every entry as a placeholder while the section is unpublished", () => {
    if (TESTIMONIALS.published) return;
    expect(TESTIMONIALS.items.every((testimonial) => testimonial.placeholder)).toBe(true);
  });
});
