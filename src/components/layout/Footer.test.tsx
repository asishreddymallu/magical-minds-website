// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { Footer } from "./Footer";

afterEach(cleanup);

const footer = () => screen.getByRole("contentinfo");
const constellation = () => footer().querySelector("[data-constellation]") as HTMLElement;
const starsIn = (element: Element) => [...element.querySelectorAll("svg")];

describe("Footer: the demo call to action", () => {
  it("offers a 'Book a free demo' link to the contact page", () => {
    render(<Footer />);

    const demo = screen.getByRole("link", { name: "Book a free demo" });
    expect(demo.getAttribute("href")).toBe("/contact#book-demo");
  });

  it("is the primary button on navy: gold with navy text", () => {
    render(<Footer />);

    const classes = screen.getByRole("link", { name: "Book a free demo" }).className.split(" ");
    expect(classes).toContain("bg-gold");
    expect(classes).toContain("text-navy-950");
  });

  it("comes before the link columns", () => {
    render(<Footer />);

    const demo = screen.getByRole("link", { name: "Book a free demo" });
    const quickLinks = screen.getByRole("navigation", { name: "Footer" });
    expect(demo.compareDocumentPosition(quickLinks) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });
});

describe("Footer: the constellation", () => {
  it("is three stars: two gold and one small red", () => {
    render(<Footer />);

    const stars = starsIn(constellation());
    expect(stars).toHaveLength(3);
    expect(stars.filter((star) => star.getAttribute("class")?.includes("fill-gold"))).toHaveLength(2);
    expect(stars.filter((star) => star.getAttribute("class")?.includes("fill-red"))).toHaveLength(1);
  });

  it("is the footer's only decoration: no stars scattered anywhere else", () => {
    render(<Footer />);

    expect(starsIn(footer())).toHaveLength(starsIn(constellation()).length);
  });

  it("is hidden from assistive tech and cannot be clicked", () => {
    render(<Footer />);

    expect(constellation().getAttribute("aria-hidden")).toBe("true");
    expect(constellation().className).toContain("pointer-events-none");
  });

  it("is pinned to the top-right corner, outside the content", () => {
    render(<Footer />);

    const classes = constellation().className.split(" ");
    expect(classes).toContain("absolute");
    expect(classes.some((name) => name.startsWith("top-"))).toBe(true);
    expect(classes.some((name) => name.startsWith("right-"))).toBe(true);
  });
});
