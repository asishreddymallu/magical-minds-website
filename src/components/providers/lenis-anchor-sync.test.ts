// @vitest-environment jsdom
/**
 * Bringing Lenis up to date before it glides to an in-page link (lenis-anchor-sync.ts). A stand-in
 * for Lenis records what it is asked to do, and a bubbling listener on the window stands where
 * Lenis's own anchor handler listens.
 */
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { type LenisScroll, syncLenisBeforeAnchorClicks } from "./lenis-anchor-sync";

/** Where Lenis last saw the page, and where the page is. */
interface Scrolls {
  readonly seen: number;
  readonly page: number;
}

/** Lenis focused-and-clicked out of step: it saw the top, and the focus moved the page to the rail. */
const OUT_OF_STEP: Scrolls = { seen: 0, page: 881 };

describe("syncLenisBeforeAnchorClicks", () => {
  let order: string[];
  let stopSync: () => void;
  /** Stands where Lenis listens, and keeps jsdom, which cannot follow a link, on the page. */
  const lenisClick = (event: Event) => {
    event.preventDefault();
    order.push("Lenis's click");
  };

  const start = ({ seen, page }: Scrolls) => {
    const lenis: LenisScroll = { animatedScroll: seen, actualScroll: page, reset: () => order.push("reset") };
    stopSync = syncLenisBeforeAnchorClicks(lenis);
  };

  const clickOn = (html: string, selector: string) => {
    document.body.innerHTML = html;
    document.querySelector<HTMLElement>(selector)!.click();
  };

  beforeEach(() => {
    order = [];
    window.addEventListener("click", lenisClick);
  });

  afterEach(() => {
    stopSync();
    window.removeEventListener("click", lenisClick);
    document.body.innerHTML = "";
  });

  test("brings Lenis up to the page before its own handler sees a click on an in-page link", () => {
    start(OUT_OF_STEP);
    clickOn(`<a href="#starters">Level 1: Starters</a>`, "a");
    expect(order).toEqual(["reset", "Lenis's click"]);
  });

  test("does so for a click on something inside the link, such as its number", () => {
    start(OUT_OF_STEP);
    clickOn(`<a href="#starters"><span>1</span> Starters</a>`, "span");
    expect(order).toEqual(["reset", "Lenis's click"]);
  });

  test.each([
    ["at the same place", { seen: 881, page: 881 }],
    ["less than a pixel apart, as Lenis's own scroll lands", { seen: 880.6, page: 881 }],
  ])("leaves Lenis alone when it and the page agree: %s", (_, scrolls) => {
    start(scrolls);
    clickOn(`<a href="#starters">Starters</a>`, "a");
    expect(order).toEqual(["Lenis's click"]);
  });

  test.each([
    ["a button", `<button type="button">Menu</button>`, "button"],
    ["a link to another page", `<a href="/about">About</a>`, "a"],
  ])("leaves clicks on %s alone, which Lenis does not glide for", (_, html, selector) => {
    start(OUT_OF_STEP);
    clickOn(html, selector);
    expect(order).toEqual(["Lenis's click"]);
  });

  test("stops listening when cleaned up", () => {
    start(OUT_OF_STEP);
    stopSync();
    clickOn(`<a href="#starters">Starters</a>`, "a");
    expect(order).toEqual(["Lenis's click"]);
  });
});
