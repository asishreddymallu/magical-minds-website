// @vitest-environment jsdom
import type { EventEmitter } from "node:events";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { STYLE_WAIT_MS } from "@/components/home/live/dom";
import { setCurrentLenis } from "@/components/providers/scroll-coordination";
import { LIGHTBOX } from "@/content/lightbox";
import { SWIPE_MIN_PX } from "@/lib/gallery/lightbox";
import { setupLightbox, type Lightbox } from "./lightbox";

const PHOTOS = [
  { file: "a", alt: "A student at the abacus", width: 312, height: 416, color: "rgb(29, 30, 86)" },
  { file: "b", alt: "A trophy", width: 554, height: 416, color: "rgb(230, 227, 225)" },
  { file: "c", alt: "A certificate", width: 416, height: 416, color: "rgb(243, 235, 213)" },
];
const absolute = (path: string) => new URL(path, window.location.href).href;

let reduced = false;
const animate = vi.fn();
/** requestAnimationFrame's callbacks, waiting for the next frame. */
const frames = new Map<number, FrameRequestCallback>();
let lastFrame = 0;
function drawFrame() {
  const due = [...frames.values()];
  frames.clear();
  for (const callback of due) callback(performance.now());
}
const lenis = { stop: vi.fn(), start: vi.fn() };
const report = vi.fn();

beforeAll(() => {
  // jsdom has the <dialog> element but not its modal behaviour, nor animations or media queries.
  // Like the browser's, this showModal focuses the dialog's first control.
  HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
    this.setAttribute("open", "");
    this.querySelector<HTMLElement>("button")?.focus();
  };
  HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
    if (!this.open) return;
    this.removeAttribute("open");
    this.dispatchEvent(new Event("close"));
  };
  Element.prototype.animate = animate as unknown as Element["animate"];
  window.requestAnimationFrame = (callback) => {
    frames.set(++lastFrame, callback);
    return lastFrame;
  };
  window.cancelAnimationFrame = (id) => frames.delete(id);
  window.matchMedia = ((query: string) => ({ matches: reduced && query.includes("reduce") })) as unknown as typeof window.matchMedia;
});

let grid: HTMLUListElement;
let styles: HTMLStyleElement;
let lightbox: Lightbox;

function makeGrid() {
  grid = document.createElement("ul");
  grid.innerHTML = PHOTOS.map(
    ({ file, alt, width, height, color }) =>
      `<li style="background-color: ${color}"><a href="/images/gallery/${file}-xl.webp"><picture><img alt="${alt}" width="${width}" height="${height}"></picture></a></li>`,
  ).join("");
  document.body.append(grid);
}

const links = () => [...grid.querySelectorAll("a")];
/** Opens on this thumbnail and draws the next frame, where the dialog shows. */
function openAt(link: HTMLAnchorElement) {
  lightbox.open(link);
  drawFrame();
}
const dialog = () => document.querySelector<HTMLDialogElement>("dialog.lightbox")!;
const shown = () => dialog().querySelector<HTMLImageElement>("figure img")!;
const button = (label: string) => dialog().querySelector<HTMLButtonElement>(`button[aria-label="${label}"]`)!;
/** The place the eye reads ("2 of 3"); a screen reader hears the photo's alt text after it. */
const count = () => dialog().querySelector(".lightbox-count")!.firstChild?.textContent;
/** A press: a mouse's, on this element. */
const press = (target: Element) => target.dispatchEvent(new PointerEvent("pointerdown", { pointerType: "mouse", isPrimary: true, bubbles: true }));
const key = (name: string, init: KeyboardEventInit = {}) => {
  const event = new KeyboardEvent("keydown", { key: name, bubbles: true, cancelable: true, ...init });
  (document.activeElement ?? dialog()).dispatchEvent(event);
  return event;
};
function pointer(type: string, x: number, y: number, init: PointerEventInit = {}) {
  dialog().dispatchEvent(new PointerEvent(type, { clientX: x, clientY: y, pointerId: 1, pointerType: "touch", isPrimary: true, bubbles: true, ...init }));
}
function swipe(dx: number, dy: number, init: PointerEventInit = {}) {
  pointer("pointerdown", 200, 400, init);
  pointer("pointerup", 200 + dx, 400 + dy, init);
}

/** What jsdom says it cannot do (a navigation, here), kept from the console while `run` runs. */
function jsdomComplaints(run: () => void): string[] {
  const console = (globalThis as unknown as { jsdom: { virtualConsole: EventEmitter } }).jsdom.virtualConsole;
  const listeners = console.listeners("jsdomError") as ((error: Error) => void)[];
  const complaints: string[] = [];
  console.removeAllListeners("jsdomError");
  console.on("jsdomError", (error: Error) => complaints.push(error.message));
  try {
    run();
  } finally {
    console.removeAllListeners("jsdomError");
    for (const listener of listeners) console.on("jsdomError", listener);
  }
  return complaints;
}

beforeEach(() => {
  reduced = false;
  styles = document.createElement("style");
  styles.textContent = ".lightbox { --lightbox: 1; }";
  document.head.append(styles);
  makeGrid();
  setCurrentLenis(lenis as never);
  lightbox = setupLightbox(grid, report);
});

afterEach(() => {
  lightbox.undo();
  setCurrentLenis(undefined);
  frames.clear();
  grid.remove();
  styles.remove();
  document.documentElement.style.overflow = "";
  vi.clearAllMocks();
  vi.useRealTimers();
});

describe("setting up", () => {
  it("adds a closed dialog after the grid, named, with a named Close, Previous and Next", () => {
    expect(grid.nextElementSibling).toBe(dialog());
    expect(dialog().open).toBe(false);
    expect(dialog().getAttribute("aria-label")).toBe(LIGHTBOX.label);
    expect(dialog().hasAttribute("data-lenis-prevent")).toBe(true);
    expect([...dialog().querySelectorAll("button")].map((b) => b.getAttribute("aria-label"))).toEqual([LIGHTBOX.close, LIGHTBOX.previous, LIGHTBOX.next]);
    for (const b of dialog().querySelectorAll("button")) {
      expect(b.type).toBe("button");
      expect(b.querySelector("svg")?.getAttribute("aria-hidden")).toBe("true");
    }
    expect(dialog().querySelector(".lightbox-count")?.getAttribute("aria-live")).toBe("polite");
  });

  it("puts Close first, so it is the control showModal() focuses", () => {
    expect(dialog().querySelector("a[href], button, [tabindex]")).toBe(button(LIGHTBOX.close));
  });

  it("tells assistive tech that each thumbnail now opens a dialog", () => {
    for (const link of links()) expect(link.getAttribute("aria-haspopup")).toBe("dialog");
  });

  it("asks for no photo until it is opened", () => {
    expect(dialog().querySelector("img, source")).toBeNull();
  });
});

describe("opening", () => {
  it("shows the photo the thumbnail links to, at its lightbox size, AVIF first", () => {
    openAt(links()[1]);
    expect(dialog().open).toBe(true);
    expect(shown().getAttribute("src")).toBe(absolute("/images/gallery/b-xl.webp"));
    expect(dialog().querySelector("source")?.getAttribute("srcset")).toBe(absolute("/images/gallery/b-xl.avif"));
    expect(dialog().querySelector("source")?.getAttribute("type")).toBe("image/avif");
    expect(shown().alt).toBe("A trophy");
    expect(shown().getAttribute("decoding")).toBe("async");
  });

  it("gives the photo its box at once, in the thumbnail's shape and filled with its colour", () => {
    openAt(links()[1]);
    const figure = dialog().querySelector<HTMLElement>("figure")!;
    expect(Number(figure.style.getPropertyValue("--ratio"))).toBeCloseTo(554 / 416);
    expect(figure.style.backgroundColor).toBe(PHOTOS[1].color);
    expect([shown().getAttribute("width"), shown().getAttribute("height")]).toEqual(["554", "416"]);
  });

  it("says where it is, and what the photo shows to a screen reader, as the dialog's description", () => {
    openAt(links()[1]);
    const said = dialog().querySelector(".lightbox-count")!;
    expect(count()).toBe(`2 ${LIGHTBOX.of} 3`);
    expect(said.querySelector(".sr-only")?.textContent).toBe(`. ${PHOTOS[1].alt}`);
    expect(dialog().getAttribute("aria-describedby")).toBe(said.id);
    key("ArrowRight");
    expect(said.textContent).toBe(`3 ${LIGHTBOX.of} 3. ${PHOTOS[2].alt}`);
  });

  it("stops the page scrolling behind it, Lenis included", () => {
    openAt(links()[0]);
    expect(lenis.stop).toHaveBeenCalledOnce();
    expect(document.documentElement.style.overflow).toBe("hidden");
  });

  it("does not slide the first photo in: it opens on it", () => {
    openAt(links()[0]);
    expect(animate).not.toHaveBeenCalled();
  });

  it("builds the photo and holds the page at once, and shows the dialog in the frame that draws it", () => {
    lightbox.open(links()[1]);
    expect(count()).toBe(`2 ${LIGHTBOX.of} 3`);
    expect(lenis.stop).toHaveBeenCalledOnce();
    expect(dialog().open).toBe(false);
    drawFrame();
    expect(dialog().open).toBe(true);
  });

  it("ignores a second click before that frame", () => {
    const showModal = vi.spyOn(HTMLDialogElement.prototype, "showModal");
    lightbox.open(links()[0]);
    lightbox.open(links()[2]);
    drawFrame();
    expect(showModal).toHaveBeenCalledOnce();
    expect(count()).toBe(`1 ${LIGHTBOX.of} 3`);
    expect(lenis.stop).toHaveBeenCalledOnce();
    showModal.mockRestore();
  });

  it("waits for its stylesheet, and opens once it has come", () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    styles.remove();
    lightbox.open(links()[0]);
    drawFrame();
    expect(dialog().open).toBe(false);
    document.head.append(styles);
    vi.advanceTimersByTime(100);
    drawFrame();
    expect(dialog().open).toBe(true);
  });

  it("reports styles that never come, and sends the visitor to the large WebP instead", () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    styles.remove();
    lightbox.open(links()[0]);
    const complaints = jsdomComplaints(() => vi.advanceTimersByTime(STYLE_WAIT_MS + 100));
    expect(dialog().open).toBe(false);
    expect(report).toHaveBeenCalledWith(expect.any(Error));
    expect(complaints).toEqual([expect.stringMatching(/navigation/)]);
  });

  it("lets the page scroll again, reports it and follows the link, if the dialog cannot show", () => {
    const failure = new Error("The dialog is not in the page");
    const showModal = vi.spyOn(HTMLDialogElement.prototype, "showModal").mockImplementationOnce(() => {
      throw failure;
    });
    try {
      const complaints = jsdomComplaints(() => openAt(links()[1]));
      expect(report).toHaveBeenCalledWith(failure);
      expect(complaints).toEqual([expect.stringMatching(/navigation/)]);
      expect(lenis.start).toHaveBeenCalledOnce();
      expect(document.documentElement.style.overflow).toBe("");
    } finally {
      showModal.mockRestore();
    }
  });

  it("ignores a link that is not one of the grid's, and a second open while open", () => {
    const stranger = document.createElement("a");
    stranger.href = "/elsewhere.webp";
    lightbox.open(stranger);
    expect(dialog().open).toBe(false);
    openAt(links()[0]);
    openAt(links()[2]);
    expect(count()).toBe(`1 ${LIGHTBOX.of} 3`);
  });
});

describe("stepping through", () => {
  it("steps with the arrow keys, round the ends", () => {
    openAt(links()[2]);
    expect(key("ArrowRight").defaultPrevented).toBe(true);
    expect(shown().alt).toBe(PHOTOS[0].alt);
    expect(count()).toBe(`1 ${LIGHTBOX.of} 3`);
    key("ArrowLeft");
    expect(shown().alt).toBe(PHOTOS[2].alt);
    expect(count()).toBe(`3 ${LIGHTBOX.of} 3`);
  });

  it("leaves Alt, Ctrl or Cmd with an arrow to the browser (Back and Forward)", () => {
    openAt(links()[0]);
    for (const modifier of ["altKey", "ctrlKey", "metaKey"] as const) {
      expect(key("ArrowLeft", { [modifier]: true }).defaultPrevented, modifier).toBe(false);
    }
    expect(shown().alt).toBe(PHOTOS[0].alt);
  });

  it("leaves other keys alone", () => {
    openAt(links()[0]);
    expect(key("ArrowDown").defaultPrevented).toBe(false);
    expect(key("Enter").defaultPrevented).toBe(false);
    expect(shown().alt).toBe(PHOTOS[0].alt);
  });

  it("steps with Previous and Next, round the ends", () => {
    openAt(links()[0]);
    button(LIGHTBOX.previous).click();
    expect(shown().alt).toBe(PHOTOS[2].alt);
    button(LIGHTBOX.next).click();
    button(LIGHTBOX.next).click();
    expect(shown().alt).toBe(PHOTOS[1].alt);
  });

  it("draws a new picture for each photo, so the last one never shows in the next one's box", () => {
    openAt(links()[0]);
    const first = shown();
    key("ArrowRight");
    expect(shown()).not.toBe(first);
    expect(dialog().querySelectorAll("figure img")).toHaveLength(1);
  });

  it("slides the photo in from the side it comes from", () => {
    openAt(links()[0]);
    key("ArrowRight");
    key("ArrowLeft");
    const froms = animate.mock.calls.map(([frames]) => (frames as Keyframe[])[0].transform);
    expect(froms).toEqual(["translateX(2rem)", "translateX(-2rem)"]);
  });

  it("does not slide under reduced motion: the next photo is simply there", () => {
    reduced = true;
    openAt(links()[0]);
    key("ArrowRight");
    expect(shown().alt).toBe(PHOTOS[1].alt);
    expect(animate).not.toHaveBeenCalled();
  });
});

describe("swiping on a phone", () => {
  it("steps on with a swipe to the left and back with one to the right", () => {
    openAt(links()[0]);
    swipe(-120, 10);
    expect(shown().alt).toBe(PHOTOS[1].alt);
    swipe(120, -10);
    expect(shown().alt).toBe(PHOTOS[0].alt);
  });

  it("ignores a finger that moves mostly up or down, or not far enough", () => {
    openAt(links()[0]);
    swipe(-80, 300);
    swipe(-(SWIPE_MIN_PX - 1), 0);
    expect(shown().alt).toBe(PHOTOS[0].alt);
  });

  it("ignores a mouse drag, a second finger, and a gesture the browser took over", () => {
    openAt(links()[0]);
    swipe(-200, 0, { pointerType: "mouse" });
    swipe(-200, 0, { isPrimary: false });
    pointer("pointerdown", 200, 400);
    dialog().dispatchEvent(new PointerEvent("pointercancel", { pointerId: 1, bubbles: true }));
    pointer("pointerup", 0, 400);
    expect(shown().alt).toBe(PHOTOS[0].alt);
  });

  it("ignores a lift from another pointer than the one that touched", () => {
    openAt(links()[0]);
    pointer("pointerdown", 200, 400);
    pointer("pointerup", 0, 400, { pointerId: 2 });
    expect(shown().alt).toBe(PHOTOS[0].alt);
  });
});

describe("keeping focus inside, and closing", () => {
  it("keeps Tab inside: on from the last control is the first, back from the first is the last", () => {
    openAt(links()[0]);
    button(LIGHTBOX.next).focus();
    expect(key("Tab").defaultPrevented).toBe(true);
    expect(document.activeElement).toBe(button(LIGHTBOX.close));
    expect(key("Tab", { shiftKey: true }).defaultPrevented).toBe(true);
    expect(document.activeElement).toBe(button(LIGHTBOX.next));
  });

  it("closes with Close, gives focus back to the thumbnail that opened it and lets the page scroll", () => {
    openAt(links()[1]);
    key("ArrowRight");
    button(LIGHTBOX.close).click();
    expect(dialog().open).toBe(false);
    expect(document.activeElement).toBe(links()[1]);
    expect(lenis.start).toHaveBeenCalledOnce();
    expect(document.documentElement.style.overflow).toBe("");
  });

  it("closes on a click in the dim space around the photo, not on the photo", () => {
    openAt(links()[0]);
    const figure = dialog().querySelector("figure")!;
    press(figure);
    figure.click();
    expect(dialog().open).toBe(true);
    press(dialog());
    dialog().click();
    expect(dialog().open).toBe(false);
  });

  it("stays open after a drag from the photo or a button that ends in the dim space", () => {
    openAt(links()[0]);
    // The browser sends the click to the element the press and the release share: the dialog.
    press(shown());
    dialog().click();
    expect(dialog().open).toBe(true);
    press(button(LIGHTBOX.next));
    dialog().click();
    expect(dialog().open).toBe(true);
  });

  it("closes as the browser closes it on Escape", () => {
    openAt(links()[0]);
    dialog().close();
    expect(document.activeElement).toBe(links()[0]);
    expect(lenis.start).toHaveBeenCalledOnce();
  });

  it("leaves focus where the visitor put it between the dialog shutting and its close event", () => {
    openAt(links()[0]);
    // The browser shuts the dialog and fires `close` a task later; the visitor tabs on in between.
    dialog().removeAttribute("open");
    links()[2].focus();
    dialog().dispatchEvent(new Event("close"));
    expect(document.activeElement).toBe(links()[2]);
    expect(lenis.start).toHaveBeenCalledOnce();
  });

  it("lets a late close event from the last viewing be, once it is opening again", () => {
    openAt(links()[0]);
    // The browser shuts it, and its close event is still to come when the visitor opens another photo.
    dialog().removeAttribute("open");
    lightbox.open(links()[2]);
    dialog().dispatchEvent(new Event("close"));
    expect(document.documentElement.style.overflow).toBe("hidden");
    drawFrame();
    dialog().dispatchEvent(new Event("close"));
    expect(dialog().open).toBe(true);
    expect(document.documentElement.style.overflow).toBe("hidden");
    dialog().close();
    expect(document.documentElement.style.overflow).toBe("");
    expect(lenis.start).toHaveBeenCalledTimes(lenis.stop.mock.calls.length);
    expect(document.activeElement).toBe(links()[2]);
  });

  it("gives focus back to the thumbnail when the browser left it on the page", () => {
    openAt(links()[1]);
    dialog().removeAttribute("open");
    (document.activeElement as HTMLElement).blur();
    dialog().dispatchEvent(new Event("close"));
    expect(document.activeElement).toBe(links()[1]);
  });
});

describe("undo", () => {
  it("closes an open lightbox, lets the page scroll, and takes the dialog and the links' popup flag away", () => {
    openAt(links()[0]);
    lightbox.undo();
    expect(document.querySelector("dialog.lightbox")).toBeNull();
    expect(lenis.start).toHaveBeenCalledOnce();
    expect(document.documentElement.style.overflow).toBe("");
    for (const link of links()) expect(link.hasAttribute("aria-haspopup")).toBe(false);
  });

  it("cancels an open still waiting for its frame, and lets the page scroll", () => {
    lightbox.open(links()[0]);
    lightbox.undo();
    expect(frames.size).toBe(0);
    expect(lenis.start).toHaveBeenCalledOnce();
    expect(document.documentElement.style.overflow).toBe("");
  });

  it("cancels an open still waiting for its styles", () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    styles.remove();
    lightbox.open(links()[0]);
    lightbox.undo();
    document.head.append(styles);
    vi.advanceTimersByTime(STYLE_WAIT_MS + 100);
    expect(report).not.toHaveBeenCalled();
    expect(lenis.stop).not.toHaveBeenCalled();
  });
});
