// @vitest-environment jsdom
/**
 * The testimonial carousel's controls (carousel.ts) on fake timers: the controls and their order,
 * auto-advance only while wholly on screen in a tab on view, Previous and Next and what they say (and
 * when those words go), the interactions that stop it for good, Pause and Play, reduced motion, the
 * visitor's own scrolling, the one-or-two fallback, a setup that fails, and the undo. The rules are lib/home/carousel.test.ts; a real browser, carousel.spec.ts.
 */
import { within } from "@testing-library/react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Testimonials } from "@/components/home/Testimonials";
import { TESTIMONIAL_CONTROLS as COPY } from "@/content/testimonial-controls";
import { TESTIMONIALS, type TestimonialsContent } from "@/content/testimonials";
import { AUTO_ADVANCE_MS } from "@/lib/home/carousel";
import { STYLE_WAIT_MS } from "./dom";
import { STYLED_PROPERTY, setupCarousel } from "./carousel";

/** Where each card rests: 26rem cards and a 1.25rem gap apart, the first at 0. */
const CARD_STEP = 436;
const REST = (index: number) => index * CARD_STEP;
const COUNT = TESTIMONIALS.items.length;
const LAST = COUNT - 1;

class FakeObserver {
  static last: FakeObserver | undefined;
  readonly observed = new Set<Element>();
  constructor(readonly callback: IntersectionObserverCallback) {
    FakeObserver.last = this;
  }
  observe(target: Element) {
    this.observed.add(target);
  }
  unobserve(target: Element) {
    this.observed.delete(target);
  }
  disconnect() {
    this.observed.clear();
  }
  /** The browser saying how much of the carousel is on screen. */
  see(intersectionRatio: number) {
    const [target] = this.observed;
    this.callback([{ target, intersectionRatio } as IntersectionObserverEntry], this as unknown as IntersectionObserver);
  }
}

let styled = true;
let reducedMotion = false;
let section: HTMLElement;
let scroller: HTMLElement;
let scrollTo: ReturnType<typeof vi.fn>;
let undo: () => void = () => {};
const report = vi.fn();

function mount(content: TestimonialsContent = TESTIMONIALS) {
  document.body.innerHTML = renderToStaticMarkup(<Testimonials content={content} mode="placeholder" />);
  section = document.querySelector<HTMLElement>("#testimonials")!;
  scroller = section.querySelector<HTMLElement>(".testimonial-scroller")!;
  if (!scroller) return;
  [...scroller.querySelectorAll<HTMLElement>(".testimonial")].forEach((card, index) => {
    Object.defineProperty(card, "offsetLeft", { configurable: true, value: 144 + REST(index) });
  });
  let left = 0;
  Object.defineProperty(scroller, "scrollLeft", { configurable: true, get: () => left, set: (value: number) => (left = value) });
  scrollTo = vi.fn((options: ScrollToOptions) => {
    left = options.left!;
  });
  scroller.scrollTo = scrollTo as unknown as typeof scroller.scrollTo;
}

const slot = () => section.querySelector<HTMLElement>(".testimonial-controls")!;
const button = (name: string) => within(slot()).getByRole("button", { name });
const labels = () => [...slot().querySelectorAll("button")].map((control) => control.getAttribute("aria-label"));
const spoken = () => slot().querySelector("[aria-live='polite']")!.textContent;
const scrolledTo = () => scrollTo.mock.calls.map(([options]) => (options as ScrollToOptions).left);
const observer = () => FakeObserver.last!;
/** A pointer press, then the click it makes, as a visitor's would. */
const press = (control: HTMLElement) => {
  control.dispatchEvent(new Event("pointerdown", { bubbles: true }));
  control.click();
};

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  styled = true;
  reducedMotion = false;
  FakeObserver.last = undefined;
  report.mockClear();
  vi.stubGlobal("IntersectionObserver", FakeObserver);
  vi.stubGlobal("matchMedia", (query: string) => ({ matches: query.includes("reduce") && reducedMotion }));
  vi.spyOn(window, "getComputedStyle").mockImplementation(
    () => ({ getPropertyValue: (name: string) => (styled && name === STYLED_PROPERTY ? "1" : "") }) as unknown as CSSStyleDeclaration,
  );
  mount();
});

afterEach(() => {
  undo();
  undo = () => {};
  document.body.innerHTML = "";
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("setupCarousel", () => {
  it("puts Pause, Previous and Next in the slot before the row, Pause first", () => {
    undo = setupCarousel(section, report);
    expect(labels()).toEqual([COPY.pause, COPY.previous, COPY.next]);
    expect(slot().compareDocumentPosition(scroller) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(slot().querySelector("svg")?.getAttribute("aria-hidden")).toBe("true");
    expect(spoken()).toBe("");
  });

  it("moves on a card every 7 s while wholly on screen, round the end, and says nothing", () => {
    undo = setupCarousel(section, report);
    observer().see(1);
    vi.advanceTimersByTime(AUTO_ADVANCE_MS - 1);
    expect(scrolledTo()).toEqual([]);

    vi.advanceTimersByTime(1 + LAST * AUTO_ADVANCE_MS);
    expect(scrolledTo()).toEqual(Array.from({ length: COUNT }, (_, step) => REST((step + 1) % COUNT)));
    expect(scrollTo.mock.calls[0][0]).toMatchObject({ behavior: "smooth" });
    expect(spoken()).toBe("");
  });

  it("waits while the carousel is not wholly on screen", () => {
    undo = setupCarousel(section, report);
    observer().see(0.6);
    vi.advanceTimersByTime(3 * AUTO_ADVANCE_MS);
    expect(scrolledTo()).toEqual([]);

    observer().see(1);
    vi.advanceTimersByTime(AUTO_ADVANCE_MS / 2);
    observer().see(0.6);
    vi.advanceTimersByTime(AUTO_ADVANCE_MS);
    expect(scrolledTo()).toEqual([]);
  });

  it("waits while its tab is out of view, and goes on 7 s after it is back", () => {
    let hidden = false;
    vi.spyOn(document, "hidden", "get").mockImplementation(() => hidden);
    undo = setupCarousel(section, report);
    observer().see(1);
    vi.advanceTimersByTime(AUTO_ADVANCE_MS / 2);
    hidden = true;
    document.dispatchEvent(new Event("visibilitychange"));
    vi.advanceTimersByTime(3 * AUTO_ADVANCE_MS);
    expect(scrolledTo()).toEqual([]);

    hidden = false;
    document.dispatchEvent(new Event("visibilitychange"));
    vi.advanceTimersByTime(AUTO_ADVANCE_MS - 1);
    expect(scrolledTo()).toEqual([]);
    vi.advanceTimersByTime(1);
    expect(scrolledTo()).toEqual([REST(1)]);
  });

  it("moves a card with Next and Previous, round the ends, and says where it is", () => {
    undo = setupCarousel(section, report);
    press(button(COPY.next));
    expect(scrolledTo()).toEqual([REST(1)]);
    expect(spoken()).toBe(`Testimonial 2 of ${COUNT}`);

    press(button(COPY.previous));
    press(button(COPY.previous));
    expect(scrolledTo()).toEqual([REST(1), REST(0), REST(LAST)]);
    expect(spoken()).toBe(`Testimonial ${COUNT} of ${COUNT}`);
  });

  it("stops for good once Next is used: Pause becomes Play", () => {
    undo = setupCarousel(section, report);
    observer().see(1);
    press(button(COPY.next));
    expect(labels()[0]).toBe(COPY.play);

    vi.advanceTimersByTime(5 * AUTO_ADVANCE_MS);
    expect(scrolledTo()).toEqual([REST(1)]);
  });

  it.each([
    ["focus in the row", () => scroller.dispatchEvent(new FocusEvent("focusin", { bubbles: true }))],
    ["a key", () => scroller.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }))],
    ["a press on a card", () => scroller.querySelector("figure")!.dispatchEvent(new Event("pointerdown", { bubbles: true }))],
    ["a sideways wheel", () => scroller.dispatchEvent(new WheelEvent("wheel", { deltaX: 40, bubbles: true }))],
  ])("stops for good on %s", (_name, interact) => {
    undo = setupCarousel(section, report);
    observer().see(1);
    interact();
    expect(labels()[0]).toBe(COPY.play);
    vi.advanceTimersByTime(3 * AUTO_ADVANCE_MS);
    expect(scrolledTo()).toEqual([]);
  });

  it("keeps going when the page scrolls under the pointer", () => {
    undo = setupCarousel(section, report);
    observer().see(1);
    scroller.dispatchEvent(new WheelEvent("wheel", { deltaY: 120, bubbles: true }));
    expect(labels()[0]).toBe(COPY.pause);
    vi.advanceTimersByTime(AUTO_ADVANCE_MS);
    expect(scrolledTo()).toEqual([REST(1)]);
  });

  it("pauses and plays with its own button, which is no interaction of its own", () => {
    undo = setupCarousel(section, report);
    observer().see(1);
    const pause = button(COPY.pause);
    pause.dispatchEvent(new FocusEvent("focusin", { bubbles: true }));
    expect(labels()[0]).toBe(COPY.pause);

    press(pause);
    expect(pause.getAttribute("aria-label")).toBe(COPY.play);
    vi.advanceTimersByTime(2 * AUTO_ADVANCE_MS);
    expect(scrolledTo()).toEqual([]);

    press(pause);
    expect(pause.getAttribute("aria-label")).toBe(COPY.pause);
    vi.advanceTimersByTime(AUTO_ADVANCE_MS);
    expect(scrolledTo()).toEqual([REST(1)]);
    expect(spoken()).toBe("");
  });

  it("starts stopped when focus is already inside", () => {
    scroller.focus();
    undo = setupCarousel(section, report);
    observer().see(1);
    expect(labels()[0]).toBe(COPY.play);
    vi.advanceTimersByTime(2 * AUTO_ADVANCE_MS);
    expect(scrolledTo()).toEqual([]);
  });

  it("has no Pause and never moves on its own under reduced motion; Previous and Next jump", () => {
    reducedMotion = true;
    undo = setupCarousel(section, report);
    expect(labels()).toEqual([COPY.previous, COPY.next]);
    observer().see(1);
    vi.advanceTimersByTime(3 * AUTO_ADVANCE_MS);
    expect(scrolledTo()).toEqual([]);

    press(button(COPY.next));
    expect(scrollTo.mock.calls[0][0]).toEqual({ left: REST(1), behavior: "instant" });
    expect(spoken()).toBe(`Testimonial 2 of ${COUNT}`);
  });

  it("follows the card the visitor scrolled to", () => {
    undo = setupCarousel(section, report);
    scroller.scrollLeft = REST(2) + 30;
    scroller.dispatchEvent(new Event("scroll"));
    vi.advanceTimersByTime(150);

    press(button(COPY.next));
    expect(scrolledTo()).toEqual([REST(3)]);
    expect(spoken()).toBe(`Testimonial 4 of ${COUNT}`);
  });

  it("lets Next win over a scroll of the visitor's that is still settling", () => {
    undo = setupCarousel(section, report);
    // A smooth scroll takes a frame or two to start: until then the row stays where it is.
    scrollTo.mockImplementation(() => {});
    scroller.scrollLeft = REST(2) + 30;
    scroller.dispatchEvent(new Event("scroll"));
    vi.advanceTimersByTime(100);
    press(button(COPY.next));
    vi.advanceTimersByTime(100);

    press(button(COPY.next));
    expect(scrolledTo()).toEqual([REST(1), REST(2)]);
    expect(spoken()).toBe(`Testimonial 3 of ${COUNT}`);
  });

  it("lets its words go once another card rests where they named one", () => {
    undo = setupCarousel(section, report);
    press(button(COPY.next));
    scroller.dispatchEvent(new Event("scroll"));
    vi.advanceTimersByTime(150);
    expect(spoken(), "Next's own scroll comes to rest on the card it named").toBe(`Testimonial 2 of ${COUNT}`);

    scroller.scrollLeft = REST(3);
    scroller.dispatchEvent(new Event("scroll"));
    vi.advanceTimersByTime(150);
    expect(spoken(), "the visitor swiped on").toBe("");
  });

  it("reports a setup that fails once its styles are in, and leaves the row as it was", () => {
    const failure = new Error("no layout");
    Object.defineProperty(scroller, "scrollLeft", {
      configurable: true,
      get: () => {
        throw failure;
      },
    });
    undo = setupCarousel(section, report);
    expect(report).toHaveBeenCalledExactlyOnceWith(failure);
    expect(slot().childNodes).toHaveLength(0);
    expect(observer().observed.size).toBe(0);

    scroller.dispatchEvent(new FocusEvent("focusin", { bubbles: true }));
    document.dispatchEvent(new Event("visibilitychange"));
    vi.advanceTimersByTime(3 * AUTO_ADVANCE_MS);
    expect(scrolledTo()).toEqual([]);
  });

  it("sets up nothing for one or two testimonials, which sit side by side (D22)", () => {
    mount({ ...TESTIMONIALS, items: TESTIMONIALS.items.slice(0, 2) });
    const before = document.body.innerHTML;
    undo = setupCarousel(section, report);
    expect(document.body.innerHTML).toBe(before);
    expect(FakeObserver.last).toBeUndefined();
  });

  it("takes its controls out and stops when undone", () => {
    undo = setupCarousel(section, report);
    observer().see(1);
    undo();
    expect(slot().childNodes).toHaveLength(0);
    expect(observer().observed.size).toBe(0);
    document.dispatchEvent(new Event("visibilitychange"));
    vi.advanceTimersByTime(3 * AUTO_ADVANCE_MS);
    scroller.dispatchEvent(new FocusEvent("focusin", { bubbles: true }));
    expect(scrolledTo()).toEqual([]);
  });

  it("waits for its styles, and reports them if they never come", () => {
    styled = false;
    undo = setupCarousel(section, report);
    expect(slot().childNodes).toHaveLength(0);
    vi.advanceTimersByTime(STYLE_WAIT_MS);
    expect(report).toHaveBeenCalledOnce();
    expect(slot().childNodes).toHaveLength(0);
  });
});
