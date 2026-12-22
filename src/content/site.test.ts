import { describe, expect, it } from "vitest";
import { buildWhatsAppUrl } from "@/lib/whatsapp";
import { HERO } from "./home";
import { JOURNEY_END } from "./journey";
import { CONTACT, DEMO_CTA, FOOTER_LINKS, NAV_LINKS, SOCIAL_LINKS, WHATSAPP } from "./site";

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
    expect(WHATSAPP.message).toBe("Hi! I'd like to know about abacus classes for my child.");
  });

  it("gives WhatsApp a number that builds a valid link", () => {
    const url = new URL(buildWhatsAppUrl(WHATSAPP.number, WHATSAPP.message));
    expect(url.hostname).toBe("wa.me");
  });

  it("gives every contact channel an href its label can be reached with", () => {
    expect(CONTACT.phoneHref).toMatch(/^tel:\+\d+$/);
    expect(CONTACT.emailHref).toBe(`mailto:${CONTACT.email}`);
  });

  it("gives every social link a name and an https URL", () => {
    expect(SOCIAL_LINKS.length).toBeGreaterThan(0);
    for (const link of SOCIAL_LINKS) {
      expect(link.label).not.toBe("");
      expect(new URL(link.href).protocol).toBe("https:");
    }
  });

  it("names each social network, so an icon can be chosen for it", () => {
    expect(SOCIAL_LINKS.map((link) => link.network)).toEqual(["instagram", "facebook", "youtube"]);
  });
});
