// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { Main, MAIN_ID } from "./Main";
import { SkipLink } from "./SkipLink";

afterEach(cleanup);

describe("Main", () => {
  it("is the page's main landmark, with the id the skip link points at", () => {
    render(<Main>content</Main>);

    expect(screen.getByRole("main").id).toBe(MAIN_ID);
    expect(MAIN_ID).toBe("main");
  });

  it("can be focused by a script (the skip link) without becoming a Tab stop", () => {
    render(<Main>content</Main>);

    expect(screen.getByRole("main").getAttribute("tabindex")).toBe("-1");
  });

  it("keeps the caller's children and classes", () => {
    render(<Main className="flex-1">content</Main>);

    const main = screen.getByRole("main");
    expect(main.textContent).toBe("content");
    expect(main.className).toBe("flex-1");
  });
});

describe("SkipLink", () => {
  it("is a link named 'Skip to content' that jumps to the main landmark", () => {
    render(<SkipLink />);

    const link = screen.getByRole("link", { name: "Skip to content" });
    expect(link.getAttribute("href")).toBe(`#${MAIN_ID}`);
  });

  it("stays out of sight until keyboard focus reaches it", () => {
    render(<SkipLink />);

    const classes = screen.getByRole("link", { name: "Skip to content" }).className.split(" ");
    expect(classes).toContain("sr-only");
    expect(classes).toContain("focus:not-sr-only");
  });
});
