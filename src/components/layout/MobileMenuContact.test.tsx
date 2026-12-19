// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { CONTACT, SOCIAL_LINKS } from "@/content/site";
import { MobileMenuContact } from "./MobileMenuContact";

afterEach(cleanup);

describe("MobileMenuContact", () => {
  it("is headed 'Say hello', like the footer's contact column", () => {
    render(<MobileMenuContact />);

    expect(screen.getByRole("heading", { name: "Say hello" })).toBeTruthy();
  });

  it("calls the phone number", () => {
    render(<MobileMenuContact />);

    const link = screen.getByRole("link", { name: CONTACT.phoneDisplay });
    expect(link.getAttribute("href")).toBe(CONTACT.phoneHref);
  });

  it("writes to the email address", () => {
    render(<MobileMenuContact />);

    const link = screen.getByRole("link", { name: CONTACT.email });
    expect(link.getAttribute("href")).toBe(CONTACT.emailHref);
  });

  it("opens a pre-filled WhatsApp chat in a new tab, and says so", () => {
    render(<MobileMenuContact />);

    const link = screen.getByRole("link", { name: /WhatsApp.*opens in a new tab/ });
    expect(link.getAttribute("href")).toMatch(/^https:\/\/wa\.me\/\d+\?text=/);
    expect(link.getAttribute("target")).toBe("_blank");
    expect(link.getAttribute("rel")).toBe("noopener noreferrer");
  });

  it.each(SOCIAL_LINKS)("links $label in a new tab, by an icon with an accessible name", (social) => {
    render(<MobileMenuContact />);

    // The \s? is jsdom's name computation, which trims the hint's leading space; browsers keep it.
    const link = screen.getByRole("link", { name: new RegExp(`^${social.label}\\s?\\(opens in a new tab\\)$`) });
    expect(link.getAttribute("href")).toBe(social.href);
    expect(link.getAttribute("target")).toBe("_blank");
    expect(link.getAttribute("rel")).toBe("noopener noreferrer");
    expect(link.querySelector("svg")?.getAttribute("aria-hidden")).toBe("true");
  });
});
