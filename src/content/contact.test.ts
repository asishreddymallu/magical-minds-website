import { describe, expect, it } from "vitest";
import { CONTACT_CHANNELS_SECTION, CONTACT_DEMO_SLOT, CONTACT_STUDENTS_SECTION, REPLY_HOURS } from "./contact";
import { DEMO_CTA } from "./site";

describe("contact content", () => {
  it("names the booking slot by the id every demo link lands on", () => {
    expect(DEMO_CTA.href).toBe(`/contact#${CONTACT_DEMO_SLOT.id}`);
  });

  it("says in the academy's own words how to book, with WhatsApp, and says plainly when it cannot", () => {
    expect(CONTACT_DEMO_SLOT.whatsAppLabel).toBe("Message us on WhatsApp to book a free demo");
    expect(CONTACT_DEMO_SLOT.fallback.length).toBeGreaterThan(0);
    expect(CONTACT_DEMO_SLOT.fallbackWithChannels).not.toBe(CONTACT_DEMO_SLOT.fallback);
  });

  it("gives its three sections ids of their own, a marker phrase that reads as the heading, and the student's way in", () => {
    const ids = [CONTACT_DEMO_SLOT.id, CONTACT_CHANNELS_SECTION.id, CONTACT_STUDENTS_SECTION.id];

    expect(new Set(ids).size).toBe(3);
    expect(`${CONTACT_DEMO_SLOT.headingStart} ${CONTACT_DEMO_SLOT.headingMarked}`).toBe("Book a free demo");
    expect(CONTACT_STUDENTS_SECTION.heading).toBe("Already a student?");
  });

  describe("the reply hours", () => {
    it("are not published until the academy says when it replies (D25)", () => {
      expect(REPLY_HOURS.published).toBe(false);
    });

    it("are a marked stand-in while unpublished, in words the launch scan catches, and never when published", () => {
      if (REPLY_HOURS.published) {
        expect(REPLY_HOURS.placeholder).toBeUndefined();
        expect(REPLY_HOURS.text).not.toMatch(/PLACEHOLDER/);
        return;
      }
      expect(REPLY_HOURS.placeholder).toBe(true);
      expect(REPLY_HOURS.text).toMatch(/^PLACEHOLDER/);
    });
  });
});
