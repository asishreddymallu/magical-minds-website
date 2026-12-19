// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Button } from "./Button";
import { Container } from "./Container";
import { Star } from "./Star";

afterEach(cleanup);

describe("Button", () => {
  it("renders a link for an app route", () => {
    render(<Button href="/about">About</Button>);

    expect(screen.getByRole("link", { name: "About" })).toHaveProperty("pathname", "/about");
  });

  it("renders a plain anchor for an external URL, a hash and a phone number", () => {
    render(
      <>
        <Button href="https://example.com/login">Login</Button>
        <Button href="#stars">Stars</Button>
        <Button href="tel:+910000000000">Call</Button>
      </>,
    );

    expect(screen.getByRole("link", { name: "Login" }).getAttribute("href")).toBe("https://example.com/login");
    expect(screen.getByRole("link", { name: "Stars" }).getAttribute("href")).toBe("#stars");
    expect(screen.getByRole("link", { name: "Call" }).getAttribute("href")).toBe("tel:+910000000000");
  });

  it("opens in the same tab by default, so Login keeps the visitor in one window", () => {
    render(<Button href="https://example.com/login">Login</Button>);

    const link = screen.getByRole("link", { name: "Login" });
    expect(link.getAttribute("target")).toBeNull();
    expect(link.getAttribute("rel")).toBeNull();
  });

  it("adds rel=noopener noreferrer to a link that opens a new tab", () => {
    render(
      <Button href="https://wa.me/1" target="_blank">
        Chat
      </Button>,
    );

    expect(screen.getByRole("link", { name: "Chat" }).getAttribute("rel")).toBe("noopener noreferrer");
  });

  it("renders a button that never submits a form by accident", () => {
    render(<Button>Press</Button>);

    expect(screen.getByRole("button", { name: "Press" }).getAttribute("type")).toBe("button");
  });

  it("lets a form button submit and be disabled", () => {
    render(
      <Button type="submit" disabled>
        Send
      </Button>,
    );

    const button = screen.getByRole("button", { name: "Send" }) as HTMLButtonElement;
    expect(button.type).toBe("submit");
    expect(button.disabled).toBe(true);
  });

  it("calls onClick", () => {
    const onClick = vi.fn();
    render(<Button onClick={onClick}>Press</Button>);

    fireEvent.click(screen.getByRole("button", { name: "Press" }));

    expect(onClick).toHaveBeenCalledOnce();
  });

  it.each([
    ["light", "primary", ["bg-navy-800", "text-white"]],
    ["dark", "primary", ["bg-gold", "text-navy-950"]],
    ["light", "secondary", ["border-navy-800", "text-navy-800"]],
    ["dark", "secondary", ["border-gold", "text-gold"]],
    ["light", "ghost", ["text-navy-800", "hover:underline"]],
    ["dark", "ghost", ["text-white", "hover:underline"]],
  ] as const)("styles the %s %s button from DESIGN.md", (tone, variant, expected) => {
    render(
      <Button tone={tone} variant={variant}>
        Go
      </Button>,
    );

    const classes = screen.getByRole("button", { name: "Go" }).className.split(" ");
    for (const name of expected) expect(classes).toContain(name);
  });

  it("is always a pill at least 52px high on phones and 48px on larger screens", () => {
    render(<Button>Go</Button>);

    const classes = screen.getByRole("button", { name: "Go" }).className.split(" ");
    expect(classes).toEqual(expect.arrayContaining(["rounded-full", "min-h-13", "md:min-h-12"]));
  });

  it("gives dark buttons a gold focus ring even outside a dark surface, and light ones none of their own", () => {
    render(
      <>
        <Button tone="dark">Dark</Button>
        <Button>Light</Button>
      </>,
    );

    expect(screen.getByRole("button", { name: "Dark" }).className).toContain("focus-visible:outline-gold");
    expect(screen.getByRole("button", { name: "Light" }).className).not.toContain("focus-visible:outline");
  });

  it("never transitions the outline or shadow, so the focus ring appears instantly", () => {
    render(<Button>Go</Button>);

    const classes = screen.getByRole("button", { name: "Go" }).className;
    expect(classes).toContain("ui-transition");
    expect(classes).not.toMatch(/transition-(all|shadow)|duration-/);
  });

  it("appends a caller's classes", () => {
    render(<Button className="w-full">Go</Button>);

    expect(screen.getByRole("button", { name: "Go" }).className).toContain("w-full");
  });
});

describe("Container", () => {
  it("applies the page width and padding", () => {
    render(<Container data-testid="box">Hi</Container>);

    expect(screen.getByTestId("box").className).toContain("page-container");
  });

  it("renders the element it is asked for and keeps extra classes", () => {
    render(
      <Container as="section" className="py-24" aria-label="Intro">
        Hi
      </Container>,
    );

    const section = screen.getByLabelText("Intro");
    expect(section.tagName).toBe("SECTION");
    expect(section.className).toBe("page-container py-24");
  });
});

describe("Star", () => {
  it("is decorative: hidden from assistive tech and not focusable", () => {
    const { container } = render(<Star />);

    const svg = container.querySelector("svg");
    expect(svg?.getAttribute("aria-hidden")).toBe("true");
    expect(svg?.getAttribute("focusable")).toBe("false");
  });

  it("is gold by default and red on request", () => {
    const { container } = render(
      <>
        <Star />
        <Star variant="red" />
      </>,
    );

    const [gold, red] = [...container.querySelectorAll("svg")].map((svg) => svg.getAttribute("class") ?? "");
    expect(gold).toContain("fill-gold");
    expect(red).toContain("fill-red");
  });

  it("is 20px by default", () => {
    const { container } = render(<Star />);

    expect(container.querySelector("svg")?.classList.contains("size-5")).toBe(true);
  });

  it.each(["size-3", "size-4", "size-8"])(
    "takes its size from the caller: %s replaces the default instead of fighting it",
    (size) => {
      const { container } = render(<Star className={`pointer-events-none ${size}`} />);

      // Tailwind emits size-3, size-4 and size-5 in ascending order, so a leftover size-5 would win.
      const classes = container.querySelector("svg")?.classList;
      expect(classes?.contains(size)).toBe(true);
      expect(classes?.contains("size-5")).toBe(false);
    },
  );

  it("treats width and height utilities as a size too", () => {
    const { container } = render(<Star className="h-3 w-3" />);

    expect(container.querySelector("svg")?.classList.contains("size-5")).toBe(false);
  });
});
