// @vitest-environment jsdom
/**
 * The odometer's DOM work (odometer.ts): which stats roll, the strips and their animations, the
 * stat's own text left in place for screen readers, the strips taken away, reduced motion and forced
 * colours, the undo and its failures. The arithmetic is lib/home/odometer.test.ts; the roll in a real
 * browser, odometer.spec.ts.
 */
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Stats } from "@/components/home/Stats";
import { STATS } from "@/content/stats";
import { type OdometerCell, ROLL_TOTAL_MS, odometerPieces, stripKeyframes } from "@/lib/home/odometer";
import { STYLE_WAIT_MS } from "./dom";
import { STYLED_PROPERTY, setupOdometer } from "./odometer";

interface FakeAnimation {
  keyframes: Keyframe[];
  options: KeyframeAnimationOptions;
  land: () => void;
  cancel: ReturnType<typeof vi.fn>;
  finished: Promise<void>;
}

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
  /** The browser saying `target` came into view. */
  enter(target: Element) {
    this.callback([{ target, isIntersecting: true } as IntersectionObserverEntry], this as unknown as IntersectionObserver);
  }
}

let styled = true;
let reducedMotion = false;
let forcedColours = false;
let animations: FakeAnimation[] = [];
let section: HTMLElement;
let undo: () => void = () => {};
const report = vi.fn();

/** Puts each stat's value at a height on a 768px screen: below it, on it or above it. */
function place(...tops: number[]) {
  values().forEach((value, index) => {
    value.getBoundingClientRect = () => ({ top: tops[index] }) as DOMRect;
  });
}

const values = () => [...section.querySelectorAll<HTMLElement>(".stats-value")];
const observer = () => FakeObserver.last!;
/** What a screen reader gets from a stat: its text outside anything hidden from it. */
const spoken = (value: HTMLElement) =>
  [...value.childNodes]
    .filter((node) => !(node instanceof Element && node.getAttribute("aria-hidden") === "true"))
    .map((node) => node.textContent)
    .join("");

beforeEach(() => {
  styled = true;
  reducedMotion = false;
  forcedColours = false;
  animations = [];
  FakeObserver.last = undefined;
  report.mockClear();
  vi.stubGlobal("innerHeight", 768);
  vi.stubGlobal("IntersectionObserver", FakeObserver);
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: (query.includes("reduce") && reducedMotion) || (query.includes("forced-colors") && forcedColours),
  }));
  vi.spyOn(window, "getComputedStyle").mockImplementation(
    () => ({ getPropertyValue: (name: string) => (styled && name === STYLED_PROPERTY ? "1" : "") }) as unknown as CSSStyleDeclaration,
  );
  Object.defineProperty(Element.prototype, "animate", {
    configurable: true,
    value(keyframes: Keyframe[], options: KeyframeAnimationOptions) {
      let land = () => {};
      let abort: (reason: unknown) => void = () => {};
      const finished = new Promise<void>((resolve, reject) => {
        land = resolve;
        abort = reject;
      });
      const animation = { keyframes, options, land, finished, cancel: vi.fn(() => abort(new DOMException("Cancelled", "AbortError"))) };
      animations.push(animation);
      return animation;
    },
  });
  document.body.innerHTML = renderToStaticMarkup(<Stats content={STATS} mode="placeholder" />);
  section = document.querySelector<HTMLElement>("[data-home-live='stats']")!;
});

afterEach(() => {
  undo();
  undo = () => {};
  delete (Element.prototype as { animate?: unknown }).animate;
  document.body.innerHTML = "";
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("setupOdometer", () => {
  it("watches only the stats still wholly below the screen", () => {
    place(900, 768, 300, -200);
    undo = setupOdometer(section, report);
    expect([...observer().observed]).toEqual(values().slice(0, 2));
  });

  it("rolls a stat in as it comes into view: a strip for each digit and separator, over its own text, which screen readers get once", () => {
    place(900, 900, 900, 900);
    undo = setupOdometer(section, report);
    const [lead] = values();
    const originals = [...lead.childNodes];
    observer().enter(lead);

    // The stat's own nodes stay where they were (nothing under a reader's cursor changes), unpainted.
    originals.forEach((node, index) => expect(lead.childNodes[index]).toBe(node));
    expect(lead.classList.contains("odometer-rolling")).toBe(true);
    expect(spoken(lead)).toBe("1,200+");
    const visual = lead.lastElementChild!;
    expect(visual.matches(".odometer[aria-hidden='true']")).toBe(true);
    const digits = [...visual.querySelectorAll(".odometer-digit")];
    expect(digits.map((digit) => digit.querySelector(".odometer-hold")?.textContent)).toEqual(["1", "2", "0", "0"]);
    const strips = (selector: string) => [...visual.querySelectorAll(`${selector} .odometer-strip`)].map((strip) => strip.textContent?.split("\n"));
    // Each strip starts blank but for the units', and ends on the stat's own glyph.
    expect(strips(".odometer-digit").map((lines) => [lines?.[0], lines?.at(-1)])).toEqual([
      ["", "1"],
      ["", "2"],
      ["", "0"],
      ["0", "0"],
    ]);
    // The comma comes in with the "1" on its left; the plus stays as text.
    expect([...visual.querySelectorAll(".odometer-separator .odometer-hold")].map((hold) => hold.textContent)).toEqual([","]);
    expect(strips(".odometer-separator")).toEqual([["", ","]]);
    expect([...visual.childNodes].filter((node) => node.nodeType === Node.TEXT_NODE).map((node) => node.textContent)).toEqual(["+"]);
    expect(observer().observed.has(lead)).toBe(false);
  });

  it("counts up by transform alone, in lines, every strip on one clock that lands within the second", () => {
    place(900, 900, 900, 900);
    undo = setupOdometer(section, report);
    const [lead] = values();
    observer().enter(lead);

    // In lines (lh), so the strips land on their glyphs at any line height a visitor's own styles set.
    const cells = odometerPieces("1,200+")!.filter((piece): piece is OdometerCell => !("text" in piece));
    expect(animations.map((animation) => animation.keyframes)).toEqual(cells.map((cell) => stripKeyframes(cell.positions)));
    for (const { options } of animations) {
      expect(options).toEqual({ duration: ROLL_TOTAL_MS, easing: "cubic-bezier(0.16, 1, 0.3, 1)", fill: "both" });
    }
    // The count grows from the right: the units move first, the "1" and its comma last, together.
    const setOff = animations.map(({ keyframes }) => keyframes.find((keyframe) => keyframe.transform !== keyframes[0].transform)?.offset);
    const [thousands, comma, hundreds, tens, units] = setOff.map(Number);
    expect(units).toBeLessThanOrEqual(tens);
    expect(tens).toBeLessThan(hundreds);
    expect(hundreds).toBeLessThan(thousands);
    expect(comma).toBe(thousands);
  });

  it("leaves a stat it cannot count up as it is: a leading zero, say", () => {
    place(900, 900, 900, 900);
    undo = setupOdometer(section, report);
    const [lead] = values();
    lead.textContent = "007";
    const before = lead.outerHTML;
    observer().enter(lead);
    expect(lead.outerHTML).toBe(before);
    expect(animations).toEqual([]);
    expect(report).not.toHaveBeenCalled();
  });

  it("takes the strips away when every strip has landed, leaving the stat as the server drew it", async () => {
    place(900, 900, 900, 900);
    undo = setupOdometer(section, report);
    const [lead] = values();
    const before = lead.outerHTML;
    const originals = [...lead.childNodes];
    observer().enter(lead);

    for (const animation of animations.slice(0, -1)) animation.land();
    await Promise.resolve();
    expect(lead.querySelector(".odometer-digit")).not.toBeNull();

    animations.at(-1)!.land();
    await vi.waitFor(() => expect(lead.outerHTML).toBe(before));
    originals.forEach((node, index) => expect(lead.childNodes[index]).toBe(node));
  });

  it("leaves stats on the screen, or above it, as the server drew them", () => {
    place(300, -200, 0, 767);
    const before = section.innerHTML;
    undo = setupOdometer(section, report);
    expect(observer().observed.size).toBe(0);
    expect(section.innerHTML).toBe(before);
  });

  it("does nothing under reduced motion", () => {
    reducedMotion = true;
    place(900, 900, 900, 900);
    const before = section.innerHTML;
    undo = setupOdometer(section, report);
    expect(FakeObserver.last).toBeUndefined();
    expect(section.innerHTML).toBe(before);
  });

  it("does nothing in forced colours, which would paint the stat's own text under the strips", () => {
    forcedColours = true;
    place(900, 900, 900, 900);
    const before = section.innerHTML;
    undo = setupOdometer(section, report);
    expect(FakeObserver.last).toBeUndefined();
    expect(section.innerHTML).toBe(before);
  });

  it("lets a stat be if reduced motion comes on before it comes into view", () => {
    place(900, 900, 900, 900);
    const before = section.innerHTML;
    undo = setupOdometer(section, report);
    reducedMotion = true;
    observer().enter(values()[0]);
    expect(animations).toEqual([]);
    expect(section.innerHTML).toBe(before);
  });

  it("stops a roll at once when undone, leaving the stat as the server drew it", async () => {
    place(900, 900, 900, 900);
    undo = setupOdometer(section, report);
    const [lead] = values();
    const before = lead.outerHTML;
    observer().enter(lead);

    undo();
    expect(animations.every((animation) => animation.cancel.mock.calls.length === 1)).toBe(true);
    expect(lead.outerHTML).toBe(before);
    expect(observer().observed.size).toBe(0);
    await Promise.resolve();
    expect(report).not.toHaveBeenCalled();
  });

  it("reports a stat it cannot roll and leaves it as it was", () => {
    delete (Element.prototype as { animate?: unknown }).animate;
    place(900, 900, 900, 900);
    const [lead] = values();
    const before = lead.outerHTML;
    undo = setupOdometer(section, report);
    observer().enter(lead);

    expect(report).toHaveBeenCalledOnce();
    expect(lead.outerHTML).toBe(before);
  });

  it("reports a setup that fails once its styles are in, and watches nothing", () => {
    place(900, 900, 900, 900);
    const failure = new Error("no layout");
    values()[1].getBoundingClientRect = () => {
      throw failure;
    };
    undo = setupOdometer(section, report);

    expect(report).toHaveBeenCalledExactlyOnceWith(failure);
    expect(observer().observed.size).toBe(0);
  });

  it("waits for its styles, and reports them if they never come", () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    styled = false;
    place(900, 900, 900, 900);
    undo = setupOdometer(section, report);
    expect(observer().observed.size).toBe(0);

    vi.advanceTimersByTime(STYLE_WAIT_MS);
    expect(report).toHaveBeenCalledOnce();
    expect(observer().observed.size).toBe(0);
  });
});
