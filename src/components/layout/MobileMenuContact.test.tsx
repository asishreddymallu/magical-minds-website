// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { CONTACT_DETAILS, WHATSAPP_MESSAGE } from "@/content/site";
import { gateContact, type PublicContact } from "@/lib/content/contact-gate";
import { MobileMenuContact } from "./MobileMenuContact";

afterEach(cleanup);

/** Every channel, as a build that shows placeholders has them. */
const ALL: PublicContact = gateContact(CONTACT_DETAILS, WHATSAPP_MESSAGE, true);

describe("MobileMenuContact", () => {
  it("is headed 'Say hello', like the footer's contact column", () => {
    render(<MobileMenuContact contact={ALL} />);

    expect(screen.getByRole("heading", { name: "Say hello" })).toBeTruthy();
  });

  it("calls the phone number", () => {
    render(<MobileMenuContact contact={ALL} />);

    const link = screen.getByRole("link", { name: CONTACT_DETAILS.phone.label });
    expect(link.getAttribute("href")).toBe(CONTACT_DETAILS.phone.href);
  });

  it("writes to the email address", () => {
    render(<MobileMenuContact contact={ALL} />);

    const link = screen.getByRole("link", { name: CONTACT_DETAILS.email.label });
    expect(link.getAttribute("href")).toBe(CONTACT_DETAILS.email.href);
  });

  it("opens a pre-filled WhatsApp chat in a new tab, and says so", () => {
    render(<MobileMenuContact contact={ALL} />);

    const link = screen.getByRole("link", { name: /WhatsApp.*opens in a new tab/ });
    expect(link.getAttribute("href")).toMatch(/^https:\/\/wa\.me\/\d+\?text=/);
    expect(link.getAttribute("target")).toBe("_blank");
    expect(link.getAttribute("rel")).toBe("noopener noreferrer");
  });

  it.each(CONTACT_DETAILS.socials.map((social) => [social.label, social] as const))(
    "links %s in a new tab, by an icon with an accessible name",
    (_label, social) => {
      render(<MobileMenuContact contact={ALL} />);

      // The \s? is jsdom's name computation, which trims the hint's leading space; browsers keep it.
      const link = screen.getByRole("link", { name: new RegExp(`^${social.label}\\s?\\(opens in a new tab\\)$`) });
      expect(link.getAttribute("href")).toBe(social.href);
      expect(link.getAttribute("target")).toBe("_blank");
      expect(link.getAttribute("rel")).toBe("noopener noreferrer");
      expect(link.querySelector("svg")?.getAttribute("aria-hidden")).toBe("true");
    },
  );

  it("draws only the channels it is given (D25)", () => {
    render(<MobileMenuContact contact={{ email: ALL.email, socials: [] }} />);

    expect(screen.getAllByRole("link").map((link) => link.getAttribute("href"))).toEqual([CONTACT_DETAILS.email.href]);
  });

  it("draws no empty list: socials alone leave out the channel list, and channels alone the social list", () => {
    const socialsOnly = render(<MobileMenuContact contact={{ socials: ALL.socials }} />);
    expect(socialsOnly.container.querySelectorAll("ul")).toHaveLength(1);
    expect(socialsOnly.container.querySelector("ul")?.children).toHaveLength(ALL.socials.length);
    socialsOnly.unmount();

    const emailOnly = render(<MobileMenuContact contact={{ email: ALL.email, socials: [] }} />);
    expect(emailOnly.container.querySelectorAll("ul")).toHaveLength(1);
    expect(emailOnly.container.querySelector("ul")?.children).toHaveLength(1);
  });

  it("is left out when no channel may show, as in production until the details are confirmed", () => {
    const { container } = render(<MobileMenuContact contact={gateContact(CONTACT_DETAILS, WHATSAPP_MESSAGE, false)} />);

    expect(container.innerHTML).toBe("");
  });
});
