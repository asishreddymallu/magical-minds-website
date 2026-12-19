// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { lockScroll, makePageInert, trapTab } from "./sheet-dom";

const SHEET_HTML = `
  <div id="sheet">
    <a id="first" href="/a">First</a>
    <button id="middle">Middle</button>
    <button id="disabled" disabled>Disabled</button>
    <span id="skipped" tabindex="-1">Programmatic only</span>
    <a id="last" href="/z">Last</a>
  </div>
  <button id="outside">Outside</button>
`;

const byId = (id: string) => document.getElementById(id) as HTMLElement;

function press(key: string, options: KeyboardEventInit = {}): KeyboardEvent {
  return new KeyboardEvent("keydown", { key, cancelable: true, bubbles: true, ...options });
}

beforeEach(() => {
  document.body.innerHTML = SHEET_HTML;
  document.documentElement.removeAttribute("style");
});

afterEach(() => {
  document.body.innerHTML = "";
  document.documentElement.removeAttribute("style");
});

describe("trapTab", () => {
  it("wraps Tab from the last control to the first", () => {
    byId("last").focus();
    const event = press("Tab");

    trapTab(event, byId("sheet"));

    expect(event.defaultPrevented).toBe(true);
    expect(document.activeElement).toBe(byId("first"));
  });

  it("wraps Shift+Tab from the first control to the last", () => {
    byId("first").focus();
    const event = press("Tab", { shiftKey: true });

    trapTab(event, byId("sheet"));

    expect(event.defaultPrevented).toBe(true);
    expect(document.activeElement).toBe(byId("last"));
  });

  it("leaves Tab alone in the middle, so the browser moves focus on its own", () => {
    byId("middle").focus();
    const event = press("Tab");

    trapTab(event, byId("sheet"));

    expect(event.defaultPrevented).toBe(false);
    expect(document.activeElement).toBe(byId("middle"));
  });

  it("pulls focus back to the first control when it has escaped the sheet", () => {
    byId("outside").focus();
    const event = press("Tab");

    trapTab(event, byId("sheet"));

    expect(event.defaultPrevented).toBe(true);
    expect(document.activeElement).toBe(byId("first"));
  });

  it("pulls focus back to the last control on Shift+Tab when it has escaped the sheet", () => {
    byId("outside").focus();
    const event = press("Tab", { shiftKey: true });

    trapTab(event, byId("sheet"));

    expect(document.activeElement).toBe(byId("last"));
  });

  it("does not count disabled buttons or tabindex=-1 elements as stops", () => {
    // With `last` removed, `middle` is the final real stop even though a disabled button and a
    // tabindex=-1 span follow it. If they counted, Tab on `middle` would move on instead of wrapping.
    byId("middle").focus();
    byId("sheet").querySelector("#last")?.remove();
    const event = press("Tab");

    trapTab(event, byId("sheet"));

    // So Tab wraps to the first stop.
    expect(document.activeElement).toBe(byId("first"));
  });

  it("keeps focus where it is when the sheet has nothing focusable", () => {
    document.body.innerHTML = `<div id="empty"></div><button id="outside">Outside</button>`;
    byId("outside").focus();
    const event = press("Tab");

    trapTab(event, byId("empty"));

    expect(event.defaultPrevented).toBe(true);
    expect(document.activeElement).toBe(byId("outside"));
  });
});

describe("makePageInert", () => {
  it("hides every other child of <body> but not the sheet", () => {
    const undo = makePageInert(byId("sheet"));

    expect(byId("outside").inert).toBe(true);
    expect(byId("sheet").inert).toBeFalsy();
    undo();
  });

  it("gives the page back when undone", () => {
    const undo = makePageInert(byId("sheet"));

    undo();

    expect(byId("outside").inert).toBe(false);
  });

  it("leaves elements that were already inert alone, and keeps them inert afterwards", () => {
    byId("outside").inert = true;
    const undo = makePageInert(byId("sheet"));

    undo();

    expect(byId("outside").inert).toBe(true);
  });

  it("skips children that are not HTML elements", () => {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    document.body.append(svg);

    const undo = makePageInert(byId("sheet"));

    expect("inert" in svg).toBe(false);
    undo();
  });
});

describe("lockScroll", () => {
  it("stops native scrolling and Lenis", () => {
    const lenis = { stop: vi.fn(), start: vi.fn() };

    const undo = lockScroll(lenis as never);

    expect(document.documentElement.style.overflow).toBe("hidden");
    expect(lenis.stop).toHaveBeenCalledOnce();
    undo();
  });

  it("restores scrolling and restarts Lenis when undone", () => {
    const lenis = { stop: vi.fn(), start: vi.fn() };
    const undo = lockScroll(lenis as never);

    undo();

    expect(document.documentElement.style.overflow).toBe("");
    expect(lenis.start).toHaveBeenCalledOnce();
  });

  it("puts back an overflow value the page had already set", () => {
    document.documentElement.style.overflow = "scroll";
    const undo = lockScroll(undefined);

    expect(document.documentElement.style.overflow).toBe("hidden");
    undo();

    expect(document.documentElement.style.overflow).toBe("scroll");
  });

  it("still locks native scrolling before Lenis is ready", () => {
    const undo = lockScroll(undefined);

    expect(document.documentElement.style.overflow).toBe("hidden");
    expect(() => undo()).not.toThrow();
  });
});
