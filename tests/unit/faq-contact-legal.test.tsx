// @vitest-environment jsdom
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ContactChannels } from "@/components/pages/contact/ContactChannels";
import { CHANNELS_CSS, DEMO_FORM_CSS, DEMO_SLOT_CSS } from "@/components/pages/contact/contact-css";
import { DemoSlot } from "@/components/pages/contact/DemoSlot";
import { StudentLogin } from "@/components/pages/contact/StudentLogin";
import { FAQ_CSS } from "@/components/pages/faq/faq-css";
import { FaqGroups } from "@/components/pages/faq/FaqGroups";
import { StillWondering } from "@/components/pages/faq/StillWondering";
import { LEGAL_CSS } from "@/components/pages/legal/legal-css";
import { LegalText } from "@/components/pages/legal/LegalDocument";
import { CONTACT_DEMO_SLOT, REPLY_HOURS } from "@/content/contact";
import { FAQ_STILL_WONDERING, type FaqGroup } from "@/content/faq";
import { LEGAL_DRAFT_NOTE, PRIVACY, TERMS, type LegalDocument } from "@/content/legal";
import { shownFaq } from "@/lib/content/faq";

/** Renders server markup into a detached container, as the browser would receive it. */
function render(element: React.ReactElement): HTMLElement {
  const container = document.createElement("div");
  container.innerHTML = renderToStaticMarkup(element);
  return container;
}

const badges = (root: HTMLElement) => root.querySelectorAll("[data-placeholder-badge]").length;

/** The text the placeholder badge adds to a summary or a heading. */
function badgeText(root: HTMLElement): string {
  return root.querySelector("[data-placeholder-badge]")?.textContent ?? "";
}

describe("the 7c stylesheets", () => {
  it.each([
    ["faq", FAQ_CSS],
    ["demo slot", DEMO_SLOT_CSS],
    ["channels", CHANNELS_CSS],
    ["legal", LEGAL_CSS],
  ])("%s CSS is flat, in a layer, and uses the brand's variables, never a raw colour", (_name, css) => {
    expect(css).toMatch(/@layer (components|utilities)/);
    expect(css).not.toMatch(/(^|[\s,{;])&/);
    expect(css).not.toMatch(/#[0-9a-f]{3,8}\b/i);
    expect(css).not.toContain("&gt;");
  });

  it("reserves the booking slot's height in one variable, for Phase 8's form to take over", () => {
    expect(DEMO_SLOT_CSS).toMatch(/--demo-slot-min: 30rem/);
    expect(DEMO_SLOT_CSS).toMatch(/min-height: var\(--demo-slot-min\)/);
  });
});

const GROUPS: readonly FaqGroup[] = [
  {
    id: "classes",
    heading: "Classes",
    questions: [
      { id: "how", question: "How?", answer: "Online.", published: true },
      { id: "when", question: "When?", answer: "PLACEHOLDER. Soon.", published: false, placeholder: true },
    ],
  },
  { id: "joining", heading: "Joining", questions: [{ id: "free", question: "Free?", answer: "Yes.", published: true }] },
];

describe("FaqGroups", () => {
  it("draws each group under an h2 of its own, each question a closed <details> with the question's id", () => {
    const faq = render(<FaqGroups groups={shownFaq(GROUPS, true)} />);

    expect([...faq.querySelectorAll("h2")].map((h2) => h2.textContent)).toEqual(["Classes", "Joining"]);
    expect([...faq.querySelectorAll("section")].map((section) => section.getAttribute("aria-labelledby"))).toEqual(["classes-heading", "joining-heading"]);
    const items = [...faq.querySelectorAll("details")];
    expect(items.map((item) => item.querySelector("summary")?.textContent)).toEqual(["How?", `When?${badgeText(faq)}`, "Free?"]);
    expect(items.every((item) => !item.hasAttribute("open"))).toBe(true);
    // The id is on the <details> itself, as the plan says: a link lands on the question and leaves it closed.
    expect(items.map((item) => item.id)).toEqual(["how", "when", "free"]);
    expect(faq.querySelectorAll("details [id]")).toHaveLength(0);
    expect(items[0].querySelector(".faq-answer")?.textContent).toBe("Online.");
  });

  it("marks only the stand-in answers with the badge", () => {
    expect(badges(render(<FaqGroups groups={shownFaq(GROUPS, true)} />))).toBe(1);
    expect(badges(render(<FaqGroups groups={shownFaq(GROUPS, false)} />))).toBe(0);
  });

  it("draws only what it is given: a group left out stays out", () => {
    const faq = render(<FaqGroups groups={shownFaq(GROUPS, false)} />);

    expect(faq.querySelectorAll("details")).toHaveLength(2);
    expect(faq.querySelector("#when")).toBeNull();
  });

  it("makes the whole summary the tap target, with a drawn icon hidden from screen readers", () => {
    const summary = render(<FaqGroups groups={shownFaq(GROUPS, false)} />).querySelector("summary");

    expect(summary?.querySelector("[aria-hidden='true']")?.className).toBe("faq-icon");
    expect(FAQ_CSS).toMatch(/\.faq-question \{[^}]*min-height: 3\.5rem/);
  });
});

describe("StillWondering", () => {
  it("offers WhatsApp first, in a new tab, and the contact page after it, when a number is published", () => {
    const section = render(<StillWondering whatsappUrl="https://wa.me/911234567890?text=Hi" />);
    const links = [...section.querySelectorAll("a")];

    expect(links.map((link) => link.getAttribute("href"))).toEqual(["https://wa.me/911234567890?text=Hi", "/contact"]);
    expect(links[0].getAttribute("target")).toBe("_blank");
    expect(links[0].textContent).toContain("opens in a new tab");
    expect(section.textContent).toContain(FAQ_STILL_WONDERING.withWhatsApp);
  });

  it("offers the contact page alone, as its primary button, without one", () => {
    const section = render(<StillWondering />);
    const links = [...section.querySelectorAll("a")];

    expect(links.map((link) => link.getAttribute("href"))).toEqual(["/contact"]);
    expect(links[0].className).toContain("bg-navy-800");
    expect(section.textContent).toContain(FAQ_STILL_WONDERING.withoutWhatsApp);
    expect(section.textContent).not.toMatch(/WhatsApp/);
  });

  it("is a call to action with the page's one marker on 'wondering', and the question mark outside it", () => {
    const section = render(<StillWondering />);

    expect(section.querySelector("section")?.hasAttribute("data-cta-zone")).toBe(true);
    expect(section.querySelectorAll(".marker")).toHaveLength(1);
    expect(section.querySelector(".marker")?.textContent).toBe("wondering");
    expect(section.querySelector("h2")?.textContent).toBe("Still wondering?");
  });
});

describe("DemoSlot", () => {
  const url = "https://wa.me/911234567890?text=Hi";

  it("is a CTA zone with the id every demo link lands on, and one marker on its heading", () => {
    const slot = render(<DemoSlot whatsappUrl={url} otherChannels placeholder={false} />).querySelector("section");

    expect(slot?.id).toBe("book-demo");
    expect(slot?.hasAttribute("data-cta-zone")).toBe(true);
    expect(slot?.getAttribute("aria-labelledby")).toBe("book-demo-heading");
    expect(slot?.querySelector("h2")?.textContent).toBe("Book a free demo");
    expect(slot?.querySelectorAll(".marker")).toHaveLength(1);
  });

  it("holds the WhatsApp message to book when WhatsApp is published", () => {
    const slot = render(<DemoSlot whatsappUrl={url} otherChannels placeholder={false} />).querySelector("section");
    const link = slot?.querySelector("a");

    expect(slot?.getAttribute("data-demo-slot")).toBe("whatsapp");
    expect(link?.getAttribute("href")).toBe(url);
    expect(link?.getAttribute("target")).toBe("_blank");
    expect(link?.textContent).toContain(CONTACT_DEMO_SLOT.whatsAppLabel);
    expect(slot?.textContent).not.toContain("not open yet");
  });

  it("is an honest line, with no link, when WhatsApp is not published", () => {
    const alone = render(<DemoSlot otherChannels={false} placeholder={false} />).querySelector("section");
    const withOthers = render(<DemoSlot otherChannels placeholder={false} />).querySelector("section");

    expect(alone?.getAttribute("data-demo-slot")).toBe("fallback");
    expect(alone?.querySelector("a")).toBeNull();
    expect(alone?.textContent).toContain(CONTACT_DEMO_SLOT.fallback);
    expect(withOthers?.querySelector("a")).toBeNull();
    expect(withOthers?.textContent).toContain(CONTACT_DEMO_SLOT.fallbackWithChannels);
  });

  it("holds the booking form while its gate is open (8c): the form's styles with it, WhatsApp kept for the phone's hint", () => {
    const form = { action: async () => ({ status: "idle" }) as const, siteKey: "site-key" };
    const slot = render(<DemoSlot whatsappUrl={url} otherChannels placeholder={false} form={form} />).querySelector("section");

    expect(slot?.getAttribute("data-demo-slot")).toBe("form");
    expect(slot?.querySelector("form")).not.toBeNull();
    expect(slot?.querySelector("style")?.textContent).toContain(DEMO_FORM_CSS);
    expect(slot?.querySelector("#demo-phone-message a")?.getAttribute("href")).toBe(url);
    expect(slot?.querySelector('a[href="/privacy"]')).not.toBeNull();
    // The slot's own WhatsApp line gives way to the form.
    expect(slot?.textContent).not.toContain(CONTACT_DEMO_SLOT.whatsAppLabel);
  });

  it("keeps the closed slot's styles free of the form's", () => {
    const slot = render(<DemoSlot whatsappUrl={url} otherChannels placeholder={false} />).querySelector("section");

    expect(slot?.querySelector("style")?.textContent).not.toContain(".demo-stack");
  });

  it("says so beside its eyebrow when the link is a stand-in, and never otherwise", () => {
    expect(badges(render(<DemoSlot whatsappUrl={url} otherChannels placeholder />))).toBe(1);
    expect(badges(render(<DemoSlot whatsappUrl={url} otherChannels placeholder={false} />))).toBe(0);
  });

  it("is a panel on the dark surface, whose decorative stars are hidden from screen readers", () => {
    const panel = render(<DemoSlot otherChannels={false} placeholder={false} />).querySelector(".demo-slot");

    expect(panel?.getAttribute("data-surface")).toBe("dark");
    expect(panel?.querySelector(".demo-slot-stars")?.getAttribute("aria-hidden")).toBe("true");
  });
});

describe("ContactChannels", () => {
  const all = {
    whatsappUrl: "https://wa.me/911234567890?text=Hi",
    phone: { label: "+91 98765 43210", href: "tel:+919876543210" },
    email: { label: "hi@academy.in", href: "mailto:hi@academy.in" },
    socials: [
      { label: "Instagram", href: "https://www.instagram.com/academy", network: "instagram" as const },
      { label: "YouTube", href: "https://www.youtube.com/academy", network: "youtube" as const },
    ],
  };

  const rows = (root: HTMLElement) => [...root.querySelectorAll("[data-channel]")].map((row) => row.getAttribute("data-channel"));

  it("lists each published channel as a row of its own, then the reply hours, under one h2", () => {
    const section = render(<ContactChannels contact={all} replyHours={{ published: true, text: "Weekdays, 9 to 5" }} placeholder={false} />);

    expect(rows(section)).toEqual(["whatsapp", "phone", "email", "social", "hours"]);
    expect(section.querySelectorAll("h2")).toHaveLength(1);
    expect(section.querySelector('[data-channel="phone"] a')?.getAttribute("href")).toBe("tel:+919876543210");
    expect(section.querySelector('[data-channel="email"] a')?.getAttribute("href")).toBe("mailto:hi@academy.in");
    expect(section.querySelector('[data-channel="hours"]')?.textContent).toContain("Weekdays, 9 to 5");
  });

  it("opens WhatsApp and each social profile in a new tab that its link's name says, and the phone and email in place", () => {
    const section = render(<ContactChannels contact={all} placeholder={false} />);
    const external = [...section.querySelectorAll("a[target='_blank']")];

    expect(external.map((link) => link.getAttribute("href"))).toEqual([all.whatsappUrl, ...all.socials.map(({ href }) => href)]);
    for (const link of external) {
      expect(link.getAttribute("rel")).toBe("noopener noreferrer");
      expect(link.textContent).toContain("opens in a new tab");
    }
    expect(section.querySelector('[data-channel="phone"] a')?.hasAttribute("target")).toBe(false);
  });

  it("draws only the channels it is given, and no reply hours unless given", () => {
    const section = render(<ContactChannels contact={{ email: all.email, socials: [] }} placeholder={false} />);

    expect(rows(section)).toEqual(["email"]);
  });

  it("names a row by its channel, so a number or an address is never alone", () => {
    const section = render(<ContactChannels contact={all} placeholder={false} />);

    expect([...section.querySelectorAll("h3")].map((h3) => h3.textContent)).toEqual(["WhatsApp", "Phone", "Email", "Follow along"]);
  });

  it("says so beside its eyebrow when what it shows is a stand-in", () => {
    expect(badges(render(<ContactChannels contact={all} placeholder />))).toBe(1);
    expect(badges(render(<ContactChannels contact={all} placeholder={false} />))).toBe(0);
  });

  it("shows a stand-in's reply hours as given", () => {
    expect(render(<ContactChannels contact={all} replyHours={REPLY_HOURS} placeholder />).textContent).toContain(REPLY_HOURS.text);
  });
});

describe("StudentLogin", () => {
  it("sends a student to the portal, in a section that is a call to action", () => {
    const section = render(<StudentLogin portalUrl="https://portal.test/login" />);

    expect(section.querySelector("h2")?.textContent).toBe("Already a student?");
    expect(section.querySelector("a")?.getAttribute("href")).toBe("https://portal.test/login");
    expect(section.querySelector("a")?.textContent).toBe("Login");
    expect(section.querySelector("section")?.hasAttribute("data-cta-zone")).toBe(true);
    expect(section.querySelector(".marker")).toBeNull();
  });
});

describe("LegalText", () => {
  const draft: LegalDocument = { published: false, draft: true, sections: [{ id: "one", heading: "One", paragraphs: ["First.", "Second."] }] };

  it("opens a draft with its note, so a reader knows it is under review", () => {
    const body = render(<LegalText document={draft} placeholder={false} />);
    const note = body.querySelector("[role='note']");

    expect(note?.textContent).toContain(LEGAL_DRAFT_NOTE.title);
    expect(note?.textContent).toContain("not legal advice");
    expect(body.firstElementChild?.querySelector("[data-legal-draft]")).toBe(note);
  });

  it("has no note once the words are no longer a draft", () => {
    expect(render(<LegalText document={{ ...draft, draft: false }} placeholder={false} />).querySelector("[role='note']")).toBeNull();
  });

  it("draws each section under its own h2, the paragraphs below it, with an id to link to", () => {
    const body = render(<LegalText document={draft} placeholder={false} />);
    const section = body.querySelector("section");

    expect(section?.id).toBe("one");
    expect(section?.getAttribute("aria-labelledby")).toBe("one-heading");
    expect(section?.querySelector("h2")?.textContent).toBe("One");
    expect([...(section?.querySelectorAll("p") ?? [])].map((p) => p.textContent)).toEqual(["First.", "Second."]);
  });

  it("says so beside the note when the words are stand-ins a build shows", () => {
    expect(badges(render(<LegalText document={draft} placeholder />))).toBe(1);
    expect(badges(render(<LegalText document={draft} placeholder={false} />))).toBe(0);
  });

  it.each([
    ["privacy", PRIVACY],
    ["terms", TERMS],
  ])("draws the whole %s draft, every heading in the order written", (_name, document) => {
    const body = render(<LegalText document={document} placeholder />);

    expect([...body.querySelectorAll("h2")].map((h2) => h2.textContent)).toEqual(document.sections.map(({ heading }) => heading));
  });
});

/* ---- Whole pages, as a build with or without placeholders renders them ---- */

const flag = vi.hoisted(() => ({ show: false, published: [] as string[] }));
vi.mock("@/lib/env/placeholder-content", () => ({
  get SHOW_PLACEHOLDER_CONTENT() {
    return flag.show;
  },
}));
vi.mock("@/lib/env/public-env", () => ({
  publicEnv: { NEXT_PUBLIC_PORTAL_URL: "https://portal.test/login", NEXT_PUBLIC_SITE_URL: "https://site.test" },
}));
// The real questions are all unpublished, so a published answer is what a page test makes of one.
vi.mock("@/content/faq", async (importOriginal) => {
  const real = await importOriginal<typeof import("@/content/faq")>();
  return {
    ...real,
    get FAQ_GROUPS() {
      return real.FAQ_GROUPS.map((group) => ({
        ...group,
        questions: group.questions.map((entry) =>
          flag.published.includes(entry.id) ? { ...entry, published: true, placeholder: undefined } : entry,
        ),
      }));
    },
  };
});

afterEach(() => {
  flag.show = false;
  flag.published = [];
  vi.resetModules();
});

async function renderPage(path: string, show: boolean): Promise<HTMLElement> {
  flag.show = show;
  vi.resetModules();
  const { default: Page } = await import(/* @vite-ignore */ path);
  return render(await Page());
}

describe("the FAQ page", () => {
  it("is its stub in production while no answer is signed off: its words, no group, no structured data", async () => {
    const page = await renderPage("@/app/(pages)/faq/page", false);

    expect(page.querySelector("main")?.hasAttribute("data-stub")).toBe(true);
    expect(page.querySelector("details")).toBeNull();
    expect(page.querySelector("script")).toBeNull();
  });

  it("shows every question with its badge where placeholders show, and still no structured data", async () => {
    const page = await renderPage("@/app/(pages)/faq/page", true);

    expect(page.querySelectorAll("section.faq-group")).toHaveLength(5);
    expect(page.querySelectorAll("details").length).toBeGreaterThan(8);
    expect(page.querySelector("script[type='application/ld+json']")).toBeNull();
    expect(page.querySelector("#still-wondering")).not.toBeNull();
  });

  it("shows in production only the answers signed off, with a FAQPage script of the same strings, and the rest stay out", async () => {
    flag.published = ["how-many-levels", "exam-online"];
    const page = await renderPage("@/app/(pages)/faq/page", false);

    expect(page.querySelector("main")?.hasAttribute("data-stub")).toBe(false);
    expect([...page.querySelectorAll("section.faq-group h2")].map((h2) => h2.textContent)).toEqual(["Levels", "Competitions"]);
    expect([...page.querySelectorAll("details summary")].map((summary) => summary.textContent)).toEqual([
      "How many levels are there?",
      "Is the competition exam online?",
    ]);
    const script = page.querySelector("script[type='application/ld+json']");
    const data = JSON.parse(script?.textContent ?? "");
    const shown = [...page.querySelectorAll("details")].map((item) => [item.querySelector("summary")?.textContent, item.querySelector("p")?.textContent]);
    expect(data.mainEntity.map((entry: { name: string; acceptedAnswer: { text: string } }) => [entry.name, entry.acceptedAnswer.text])).toEqual(shown);
    expect(page.textContent).not.toContain("PLACEHOLDER");
  });

  it("names only the signed-off answers in its structured data, in a build that shows the rest too", async () => {
    flag.published = ["travel"];
    const page = await renderPage("@/app/(pages)/faq/page", true);
    const data = JSON.parse(page.querySelector("script[type='application/ld+json']")?.textContent ?? "");

    expect(data.mainEntity.map((entry: { name: string }) => entry.name)).toEqual(["Do we have to travel to a class?"]);
  });
});

describe("the contact page", () => {
  it("is honest in production with no channel: a fallback line in the slot, no channel list, and still a way in for students", async () => {
    const page = await renderPage("@/app/(pages)/contact/page", false);

    expect(page.querySelector("#book-demo")?.getAttribute("data-demo-slot")).toBe("fallback");
    expect(page.querySelector("#book-demo")?.textContent).toContain(CONTACT_DEMO_SLOT.fallback);
    expect(page.querySelector("#channels")).toBeNull();
    expect(page.querySelector("[data-channel]")).toBeNull();
    expect(page.querySelector("#students a")?.getAttribute("href")).toBe("https://portal.test/login");
    expect(page.querySelector("main [data-page-intro] a")).toBeNull();
    expect(page.textContent).not.toMatch(/PLACEHOLDER|example\.com|00000/);
  });

  it("holds the demo WhatsApp message and lists every channel and the reply hours where placeholders show", async () => {
    const page = await renderPage("@/app/(pages)/contact/page", true);
    const slotLink = page.querySelector("#book-demo a");

    expect(page.querySelector("#book-demo")?.getAttribute("data-demo-slot")).toBe("whatsapp");
    expect(decodeURIComponent(slotLink?.getAttribute("href") ?? "")).toContain("book a free demo class");
    expect([...page.querySelectorAll("[data-channel]")].map((row) => row.getAttribute("data-channel"))).toEqual(["whatsapp", "phone", "email", "social", "hours"]);
    expect(badges(page)).toBe(2);
    expect([...page.querySelectorAll("main > section")].map((section) => section.id)).toEqual(["book-demo", "channels", "students"]);
  });

  it("has the page's one marker, on the booking heading", async () => {
    const page = await renderPage("@/app/(pages)/contact/page", true);

    expect(page.querySelectorAll(".marker")).toHaveLength(1);
    expect(page.querySelector("#book-demo-heading .marker")).not.toBeNull();
  });
});

describe.each([
  ["privacy", "@/app/(pages)/privacy/page", "Draft, under review: not legal advice"],
  ["terms", "@/app/(pages)/terms/page", "Draft, under review: not legal advice"],
])("the %s page (D32)", (_name, path, note) => {
  it("answers 404 in production until the academy approves it", async () => {
    await expect(renderPage(path, false)).rejects.toMatchObject({ digest: expect.stringContaining("404") });
  });

  it("shows the draft with its note and its badge where placeholders show", async () => {
    const page = await renderPage(path, true);

    expect(page.querySelector("h1")?.textContent).toBeTruthy();
    expect(page.querySelector("[role='note']")?.textContent).toContain(note);
    expect(page.querySelectorAll("section").length).toBeGreaterThan(4);
    expect(badges(page)).toBe(1);
  });
});

describe("the footer's last line", () => {
  async function renderFooter(show: boolean): Promise<HTMLElement> {
    flag.show = show;
    vi.resetModules();
    const { Footer } = await import("@/components/layout/Footer");
    return render(<Footer />);
  }

  it("links privacy and terms where they are published or shown", async () => {
    const footer = await renderFooter(true);
    const legal = footer.querySelector("nav[aria-label='Legal']");

    expect([...(legal?.querySelectorAll("a") ?? [])].map((link) => link.getAttribute("href"))).toEqual(["/privacy", "/terms"]);
    expect(footer.textContent).toContain("© Magical Minds Abacus Academy");
  });

  it("leaves them out of production until they are approved (D32)", async () => {
    const footer = await renderFooter(false);

    expect(footer.querySelector("nav[aria-label='Legal']")).toBeNull();
    expect(footer.querySelector('a[href="/privacy"], a[href="/terms"]')).toBeNull();
    expect(footer.textContent).toContain("© Magical Minds Abacus Academy");
  });
});
