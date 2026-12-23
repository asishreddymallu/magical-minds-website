import { describe, expect, it } from "vitest";
import type { ContactDetails } from "@/content/site";
import { gateContact, hasAnyChannel, hasDirectChannel } from "./contact-gate";

const REAL = { label: "+91 98765 43210", href: "tel:+919876543210" };
const STAND_IN = { label: "+91 00000 00000", href: "tel:+910000000000", placeholder: true } as const;

function details(overrides: Partial<ContactDetails> = {}): ContactDetails {
  return {
    published: true,
    phone: REAL,
    email: { label: "hi@academy.in", href: "mailto:hi@academy.in" },
    whatsapp: { number: "919876543210" },
    socials: [{ label: "Instagram", href: "https://www.instagram.com/academy", network: "instagram" }],
    ...overrides,
  };
}

describe("gateContact (docs/PLAN.md, Phase 7, D25)", () => {
  it("shows every confirmed channel once the details are published", () => {
    const contact = gateContact(details(), "Hello", false);

    expect(contact.phone).toEqual(REAL);
    expect(contact.email?.href).toBe("mailto:hi@academy.in");
    expect(contact.whatsappUrl).toBe("https://wa.me/919876543210?text=Hello");
    expect(contact.socials).toHaveLength(1);
  });

  it("leaves out a stand-in even when the details are marked published", () => {
    const contact = gateContact(details({ phone: STAND_IN, whatsapp: { number: "910000000000", placeholder: true } }), "Hello", false);

    expect(contact.phone).toBeUndefined();
    expect(contact.whatsappUrl).toBeUndefined();
    expect(contact.email).toBeDefined();
  });

  it("shows nothing in production until the details are published", () => {
    const contact = gateContact(details({ published: false }), "Hello", false);

    expect(contact).toEqual({ phone: undefined, email: undefined, whatsappUrl: undefined, socials: [] });
  });

  it("shows the stand-ins in a build that shows placeholders", () => {
    const contact = gateContact(details({ published: false, phone: STAND_IN }), "Hello", true);

    expect(contact.phone).toEqual(STAND_IN);
    expect(contact.socials).toHaveLength(1);
  });
});

describe("hasDirectChannel", () => {
  it("counts the phone, the email and WhatsApp, but not the socials", () => {
    expect(hasDirectChannel({ socials: [] })).toBe(false);
    expect(hasDirectChannel({ socials: details().socials })).toBe(false);
    expect(hasDirectChannel({ phone: REAL, socials: [] })).toBe(true);
    expect(hasDirectChannel({ email: REAL, socials: [] })).toBe(true);
    expect(hasDirectChannel({ whatsappUrl: "https://wa.me/1", socials: [] })).toBe(true);
  });
});

describe("hasAnyChannel", () => {
  it("counts the socials too: any channel at all is a channel to list", () => {
    expect(hasAnyChannel({ socials: [] })).toBe(false);
    expect(hasAnyChannel({ socials: details().socials })).toBe(true);
    expect(hasAnyChannel({ phone: REAL, socials: [] })).toBe(true);
  });
});
