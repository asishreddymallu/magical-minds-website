import { describe, expect, it } from "vitest";
import { LEGAL_DRAFT_NOTE, PRIVACY, TERMS, type LegalDocument } from "./legal";

const text = (document: LegalDocument) => document.sections.flatMap(({ heading, paragraphs }) => [heading, ...paragraphs]).join("\n");

describe.each([
  ["privacy", PRIVACY],
  ["terms", TERMS],
] as const)("the %s draft", (_name, document) => {
  it("is not published, and says it is a draft under review, until the academy approves it (D32)", () => {
    expect(document.published).toBe(false);
    expect(document.draft).toBe(true);
    expect(LEGAL_DRAFT_NOTE.title).toBe("Draft, under review: not legal advice");
  });

  it("gives each section a link target of its own, a heading and words", () => {
    const ids = document.sections.map(({ id }) => id);

    expect(new Set(ids).size).toBe(ids.length);
    for (const { id, heading, paragraphs } of document.sections) {
      expect(id).toMatch(/^[a-z]+(-[a-z]+)*$/);
      expect(heading.length).toBeGreaterThan(0);
      expect(paragraphs.length, id).toBeGreaterThan(0);
    }
  });

  it("marks every section a placeholder while unpublished, and none once it is published", () => {
    for (const section of document.sections) {
      expect(section.placeholder === true, section.id).toBe(!document.published);
    }
    if (document.published) expect(text(document)).not.toMatch(/PLACEHOLDER|FOR REVIEW/);
  });

  it("starts each line that needs a fact or a lawyer with PLACEHOLDER, so the launch scan catches it", () => {
    const open = document.sections.flatMap(({ paragraphs }) => paragraphs).filter((paragraph) => /PLACEHOLDER|FOR REVIEW/.test(paragraph));

    expect(open.length).toBeGreaterThan(0);
    for (const paragraph of open) expect(paragraph).toMatch(/^PLACEHOLDER\./);
  });

  it("claims nothing in a number: no fee, period or date the academy has not given us (the DPDP Act's own year apart)", () => {
    expect(text(document).replaceAll("Protection Act, 2023", "Protection Act")).not.toMatch(/\d|₹|\brs\b/i);
  });
});

describe("the privacy draft covers what the demo form will collect (Phase 8)", () => {
  const sections = Object.fromEntries(PRIVACY.sections.map((section) => [section.id, section.paragraphs.join(" ")]));

  it("says what it asks for, as the form does (8c): a parent's name, a mobile number, the child's age range and the optional best time", () => {
    expect(sections.collect).toMatch(/four things/);
    expect(sections.collect).toMatch(/your name/);
    expect(sections.collect).toMatch(/mobile number/);
    expect(sections.collect).toMatch(/child's age range/);
    expect(sections.collect).toMatch(/if you like, the best time/);
  });

  it("says the consent itself is recorded: that the box was ticked, when, and against which version", () => {
    expect(sections.collect).toMatch(/record that you ticked the box/);
    expect(sections.collect).toMatch(/which version of this page/);
  });

  it("says why, who sees it, how long it is kept and how to have it deleted", () => {
    expect(sections.why).toMatch(/contact you about the demo class/);
    expect(sections["who-sees"]).toMatch(/seen by the academy/);
    expect(sections["who-sees"]).toMatch(/do not sell/);
    expect(sections["how-long"]).toMatch(/PLACEHOLDER/);
    expect(sections.deletion).toMatch(/ask us to delete your details/);
  });

  it("flags India's DPDP Act 2023 and verifiable parental consent for a lawyer to review", () => {
    expect(sections.children).toMatch(/Digital Personal Data Protection Act, 2023/);
    expect(sections.children).toMatch(/verifiable parental consent/);
    expect(sections.children).toMatch(/FOR REVIEW/);
  });
});

describe("the terms draft", () => {
  it("covers the site, the classes, competitions, photos and the portal, and says who to ask", () => {
    expect(TERMS.sections.map(({ id }) => id)).toEqual(["using", "classes", "competitions", "photos", "portal", "law"]);
  });

  it("states the confirmed facts of the classes and the competitions, and leaves fees and refunds to the academy", () => {
    const sections = Object.fromEntries(TERMS.sections.map((section) => [section.id, section.paragraphs.join(" ")]));

    expect(sections.classes).toMatch(/online, twice a week, in numbered batches/);
    expect(sections.classes).toMatch(/PLACEHOLDER\. Fees/);
    expect(sections.competitions).toMatch(/Senior and Junior/);
    expect(sections.competitions).toMatch(/exam is held offline/);
  });
});
