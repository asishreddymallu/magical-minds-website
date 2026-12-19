import { describe, expect, it } from "vitest";
import { buildWhatsAppUrl } from "./whatsapp";

describe("buildWhatsAppUrl", () => {
  it("builds a wa.me link with the number and the pre-filled message", () => {
    const url = new URL(buildWhatsAppUrl("919876543210", "Hello there"));
    expect(url.origin).toBe("https://wa.me");
    expect(url.pathname).toBe("/919876543210");
    expect(url.searchParams.get("text")).toBe("Hello there");
  });

  it("keeps the apostrophe, punctuation and spaces of a friendly message intact", () => {
    const message = "Hi! I'd like to know about abacus classes for my child.";
    const url = new URL(buildWhatsAppUrl("919876543210", message));
    expect(url.searchParams.get("text")).toBe(message);
  });

  it("encodes characters that would break the query string", () => {
    const url = buildWhatsAppUrl("919876543210", "a&b=c #1");
    expect(url).not.toContain(" ");
    expect(url).not.toContain("#");
    expect(new URL(url).searchParams.get("text")).toBe("a&b=c #1");
  });

  it("strips spaces, dashes and a leading plus from the number", () => {
    expect(new URL(buildWhatsAppUrl("+91 98765-43210", "Hi")).pathname).toBe("/919876543210");
  });

  it("omits the text parameter when there is no message", () => {
    expect(buildWhatsAppUrl("919876543210", "")).toBe("https://wa.me/919876543210");
  });

  it("refuses a number with no digits, so a broken link never ships quietly", () => {
    expect(() => buildWhatsAppUrl("not a number", "Hi")).toThrow(/digits/);
  });
});
