import { describe, expect, it } from "vitest";
import { isIndexable, isLinked, linkedOnly, pageStatus, type GatedSection, type PageStatus } from "./page-status";

const REAL: GatedSection = { published: true, entries: [{}] };
const STAND_IN: GatedSection = { published: false, entries: [{ placeholder: true }] };
const FLIPPED_BY_HAND: GatedSection = { published: true, entries: [{}, { placeholder: true }] };
const EMPTY: GatedSection = { published: true, entries: [] };

describe("pageStatus (docs/PLAN.md, Phase 7)", () => {
  it.each<[string, boolean, GatedSection[], PageStatus]>([
    ["confirmed copy alone", true, [], "full"],
    ["confirmed copy and every section published", true, [REAL, REAL], "full"],
    ["confirmed copy, a section waiting", true, [REAL, STAND_IN], "partial"],
    ["no confirmed copy, one section published", false, [REAL, STAND_IN], "partial"],
    ["no confirmed copy, every section published", false, [REAL], "full"],
    ["nothing published", false, [STAND_IN], "stub"],
    ["nothing at all", false, [], "stub"],
    ["a section flipped to published while it still holds a stand-in", false, [FLIPPED_BY_HAND], "stub"],
    ["an empty section", false, [EMPTY], "stub"],
  ])("%s → %s", (_case, confirmed, sections, expected) => {
    expect(pageStatus({ confirmed, sections })).toBe(expected);
  });
});

describe("isIndexable and isLinked (D24)", () => {
  it("indexes and links every page but a stub", () => {
    expect(isIndexable("full")).toBe(true);
    expect(isIndexable("partial")).toBe(true);
    expect(isIndexable("stub")).toBe(false);
    expect(isLinked("partial", false)).toBe(true);
    expect(isLinked("stub", false)).toBe(false);
  });

  it("links a stub in a build that shows placeholders, so its layout can be reached and tested", () => {
    expect(isLinked("stub", true)).toBe(true);
  });
});

describe("linkedOnly", () => {
  const statusOf = new Map<string, PageStatus>([
    ["/", "partial"],
    ["/gallery", "stub"],
    ["/contact", "full"],
  ]);
  const links = [
    { label: "Home", href: "/" },
    { label: "Gallery", href: "/gallery" },
    { label: "Contact", href: "/contact" },
  ];

  it("leaves out links to stubs in production, keeping the order", () => {
    expect(linkedOnly(links, statusOf, false).map((link) => link.label)).toEqual(["Home", "Contact"]);
  });

  it("keeps every link when placeholders show", () => {
    expect(linkedOnly(links, statusOf, true)).toEqual(links);
  });

  it("throws on a link to a page the registry does not know", () => {
    expect(() => linkedOnly([{ label: "Blog", href: "/blog" }], statusOf, true)).toThrow("No page is registered at /blog");
  });
});
