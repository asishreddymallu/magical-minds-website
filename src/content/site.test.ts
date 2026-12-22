import { describe, expect, it } from "vitest";
import { buildWhatsAppUrl } from "@/lib/whatsapp";
import { HERO } from "./home";
import { JOURNEY_END } from "./journey";
import { CONTACT_DETAILS, DEMO_CTA, FOOTER_LINKS, NAV_LINKS, WHATSAPP_MESSAGE } from "./site";

describe("site content", () => {
  it("lists the navbar links in the order DESIGN.md gives", () => {
    expect(NAV_LINKS.map((link) => link.label)).toEqual([
      "Home",
      "About",
      "Programs",
      "Competitions",
      "Gallery",
      "Contact",
    ]);
  });

  it("points every nav link at a distinct app route", () => {
    const hrefs = NAV_LINKS.map((link) => link.href);
    expect(new Set(hrefs).size).toBe(hrefs.length);
    for (const href of hrefs) expect(href).toMatch(/^\/[a-z-]*$/);
  });

  it("adds the FAQ page to the footer links, so all seven routes are reachable", () => {
    expect(FOOTER_LINKS.map((link) => link.href)).toEqual([...NAV_LINKS.map((link) => link.href), "/faq"]);
  });

  it("sends the phone demo pill where the hero and the end of the Journey send theirs", () => {
    expect(DEMO_CTA).toEqual({ label: "Book a free demo", href: "/contact" });
    expect(HERO.primaryCta).toEqual(DEMO_CTA);
    expect(JOURNEY_END.primaryCta).toEqual(DEMO_CTA);
  });

  it("uses the friendly pre-filled WhatsApp message", () => {
    expect(WHATSAPP_MESSAGE).toBe("Hi! I'd like to know about abacus classes for my child.");
  });

  it("gives WhatsApp a number that builds a valid link", () => {
    const url = new URL(buildWhatsAppUrl(CONTACT_DETAILS.whatsapp.number, WHATSAPP_MESSAGE));
    expect(url.hostname).toBe("wa.me");
  });

  it("gives every contact channel an href its label can be reached with", () => {
    expect(CONTACT_DETAILS.phone.href).toMatch(/^tel:\+\d+$/);
    expect(CONTACT_DETAILS.email.href).toBe(`mailto:${CONTACT_DETAILS.email.label}`);
  });

  it("gives every social link a name and an https URL", () => {
    expect(CONTACT_DETAILS.socials.length).toBeGreaterThan(0);
    for (const link of CONTACT_DETAILS.socials) {
      expect(link.label).not.toBe("");
      expect(new URL(link.href).protocol).toBe("https:");
    }
  });

  it("keeps every stand-in marked until the academy confirms the details (D25)", () => {
    const stillStandIns = [CONTACT_DETAILS.phone, CONTACT_DETAILS.email, CONTACT_DETAILS.whatsapp, ...CONTACT_DETAILS.socials];
    if (CONTACT_DETAILS.published) return;
    for (const entry of stillStandIns) expect(entry.placeholder).toBe(true);
  });

  it("never lets a published channel be a stand-in that could reach a stranger", () => {
    const channels = [CONTACT_DETAILS.phone, CONTACT_DETAILS.email, CONTACT_DETAILS.whatsapp];
    for (const channel of channels) {
      const text = JSON.stringify(channel);
      if (text.includes("00000") || text.includes("example.com")) expect(channel.placeholder).toBe(true);
    }
  });

  it("names each social network, so an icon can be chosen for it", () => {
    expect(CONTACT_DETAILS.socials.map((link) => link.network)).toEqual(["instagram", "facebook", "youtube"]);
  });
});
