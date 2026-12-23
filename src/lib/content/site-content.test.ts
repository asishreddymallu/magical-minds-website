import { afterEach, describe, expect, it, vi } from "vitest";

const flag = vi.hoisted(() => ({ show: false }));
vi.mock("@/lib/env/placeholder-content", () => ({
  get SHOW_PLACEHOLDER_CONTENT() {
    return flag.show;
  },
}));

/** The module as a build with or without placeholders evaluates it. */
async function load(show: boolean) {
  flag.show = show;
  vi.resetModules();
  return import("./site-content");
}

afterEach(() => {
  flag.show = false;
});

describe("modeOf", () => {
  it("leaves a gated section out of production until it is published with no stand-in, and shows it where placeholders show", async () => {
    const production = await load(false);
    expect(production.modeOf(false, [{ placeholder: true }])).toBe("hidden");
    expect(production.modeOf(true, [{ placeholder: true }])).toBe("hidden");
    expect(production.modeOf(true, [{}])).toBe("published");
    expect(production.modeOf(true, [])).toBe("hidden");

    const gate = await load(true);
    expect(gate.modeOf(false, [{ placeholder: true }])).toBe("placeholder");
    expect(gate.modeOf(true, [{}])).toBe("published");
  });
});

describe("site content gates, in production (no placeholders)", () => {
  it("rates each page from what is published: the gallery and the FAQ are stubs until their content arrives", async () => {
    const { PAGE_STATUS } = await load(false);

    expect(PAGE_STATUS.gallery).toBe("stub");
    expect(PAGE_STATUS.faq).toBe("stub");
    expect(PAGE_STATUS.contact).toBe("partial");
    // Privacy and terms are drafts until the academy approves them (D32): stubs, which production answers with a 404.
    expect(PAGE_STATUS.privacy).toBe("stub");
    expect(PAGE_STATUS.terms).toBe("stub");
    // About, Programs and Competitions state confirmed facts, with gated sections still waiting: indexed and linked, but not yet full.
    expect(PAGE_STATUS.about).toBe("partial");
    expect(PAGE_STATUS.programs).toBe("partial");
    expect(PAGE_STATUS.competitions).toBe("partial");
  });

  it("links neither stub from the nav or the footer (D24)", async () => {
    const { NAV, FOOTER_NAV } = await load(false);

    expect(NAV.map((link) => link.href)).toEqual(["/", "/about", "/programs", "/competitions", "/contact"]);
    expect(FOOTER_NAV.map((link) => link.href)).not.toContain("/faq");
  });

  it("links neither legal page from the footer's last line until the academy approves them (D32)", async () => {
    const { LEGAL_NAV } = await load(false);

    expect(LEGAL_NAV).toEqual([]);
  });

  it("has no WhatsApp link to book a demo with (D25)", async () => {
    const { DEMO_WHATSAPP_URL } = await load(false);

    expect(DEMO_WHATSAPP_URL).toBeUndefined();
  });

  it("shows no stand-in contact channel (D25)", async () => {
    const { PUBLIC_CONTACT } = await load(false);

    expect(PUBLIC_CONTACT).toEqual({ phone: undefined, email: undefined, whatsappUrl: undefined, socials: [] });
  });

  it("shows a stub's own words on the gallery and FAQ, and nowhere else", async () => {
    const { showsStub } = await load(false);

    expect(showsStub("gallery")).toBe(true);
    expect(showsStub("faq")).toBe(true);
    expect(showsStub("about")).toBe(false);
  });

  it("marks a stub's metadata noindex, and gives every page its title and canonical link", async () => {
    const { metadataFor } = await load(false);

    expect(metadataFor("gallery").robots).toEqual({ index: false, follow: true });
    expect(metadataFor("about").robots).toBeUndefined();
    expect(metadataFor("programs").alternates).toEqual({ canonical: "/programs" });
  });
});

describe("site content gates, in a build that shows placeholders", () => {
  it("links every page and shows every channel, so layouts can be built and tested", async () => {
    const { NAV, FOOTER_NAV, PUBLIC_CONTACT, showsStub } = await load(true);

    expect(NAV).toHaveLength(6);
    expect(FOOTER_NAV.map((link) => link.href)).toContain("/faq");
    expect(PUBLIC_CONTACT.whatsappUrl).toMatch(/^https:\/\/wa\.me\//);
    expect(showsStub("gallery")).toBe(false);
  });

  it("links the legal pages, and the demo link carries its own message", async () => {
    const { LEGAL_NAV, DEMO_WHATSAPP_URL, PUBLIC_CONTACT } = await load(true);

    expect(LEGAL_NAV.map((link) => link.href)).toEqual(["/privacy", "/terms"]);
    expect(DEMO_WHATSAPP_URL).toMatch(/^https:\/\/wa\.me\/\d+\?text=/);
    expect(DEMO_WHATSAPP_URL).not.toBe(PUBLIC_CONTACT.whatsappUrl);
  });
});
