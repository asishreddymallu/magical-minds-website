// @vitest-environment jsdom
import { act, cleanup, render as mountWith } from "@testing-library/react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GALLERY, GALLERY_PAGE_SECTION } from "@/content/gallery";
import { GALLERY_ENCODED } from "@/content/gallery-encoded";
import { galleryPath } from "@/lib/gallery/files";
import { firstRowLength } from "@/lib/gallery/rows";

const flag = vi.hoisted(() => ({ show: false }));
vi.mock("@/lib/env/placeholder-content", () => ({
  get SHOW_PLACEHOLDER_CONTENT() {
    return flag.show;
  },
}));

const chunk = vi.hoisted(() => ({
  open: vi.fn(),
  undo: vi.fn(),
  setupLightbox: vi.fn(),
}));
vi.mock("@/components/pages/gallery/live/lightbox", () => ({ setupLightbox: chunk.setupLightbox }));

/** Renders server markup into a detached container, as the browser would receive it. */
function render(element: React.ReactElement): HTMLElement {
  const container = document.createElement("div");
  container.innerHTML = renderToStaticMarkup(element);
  return container;
}

beforeEach(() => {
  chunk.setupLightbox.mockImplementation(() => ({ open: chunk.open, undo: chunk.undo }));
});

afterEach(() => {
  flag.show = false;
  vi.clearAllMocks();
});

describe("GalleryGrid", () => {
  async function grid(mode: "published" | "placeholder" | "hidden") {
    const { GalleryGrid } = await import("@/components/pages/gallery/GalleryGrid");
    return render(<GalleryGrid content={GALLERY} mode={mode} />);
  }

  it("draws every photo in order, in a list under the section's h2, with the stand-ins' badge", async () => {
    const root = await grid("placeholder");
    const section = root.querySelector(`section#${GALLERY_PAGE_SECTION.id}`);
    expect(section?.querySelector("h2")?.textContent).toContain(GALLERY_PAGE_SECTION.heading);
    expect(root.querySelectorAll("[data-placeholder-badge]")).toHaveLength(1);
    const list = root.querySelector("ul.gallery-grid");
    expect(list?.getAttribute("role")).toBe("list");
    expect(list?.getAttribute("aria-label")).toBe(GALLERY_PAGE_SECTION.listLabel);
    expect([...root.querySelectorAll(".gallery-item img")].map((img) => img.getAttribute("alt"))).toEqual(GALLERY.photos.map(({ alt }) => alt));
  });

  it("links each thumbnail to its large WebP, which is what a click opens without JavaScript", async () => {
    const root = await grid("placeholder");
    expect([...root.querySelectorAll(".gallery-link")].map((link) => link.getAttribute("href"))).toEqual(
      GALLERY.photos.map(({ file }) => galleryPath(file, "xl", "webp")),
    );
  });

  it("sizes each thumbnail and its row share from the encoded size, tinted with its colour", async () => {
    const root = await grid("placeholder");
    for (const [index, item] of [...root.querySelectorAll<HTMLLIElement>(".gallery-item")].entries()) {
      const encoded = GALLERY_ENCODED[GALLERY.photos[index].file];
      if (!encoded) throw new Error("not encoded");
      expect(item.style.getPropertyValue("--w")).toBe(String(encoded.width));
      expect(item.style.getPropertyValue("--h")).toBe(String(encoded.height));
      expect(item.getAttribute("style")).toContain(`background-color:${encoded.color}`);
      const img = item.querySelector("img");
      expect([img?.getAttribute("width"), img?.getAttribute("height")]).toEqual([String(encoded.width), String(encoded.height)]);
      expect(img?.getAttribute("decoding")).toBe("async");
    }
  });

  it("loads the photos that can make up the first row at once, the first asked for first, and the rest lazily", async () => {
    const { GALLERY_ROW_SIZES } = await import("@/components/pages/gallery/gallery-css");
    const { encodedPhoto } = await import("@/components/ui/GalleryPicture");
    const eager = firstRowLength(GALLERY.photos.map(({ file }) => encodedPhoto(file)), GALLERY_ROW_SIZES);
    // The stand-ins' first row holds five at its widest: just below 80rem, at 12rem a row.
    expect(eager).toBe(5);
    const images = [...(await grid("placeholder")).querySelectorAll(".gallery-item img")];
    expect(images.map((img) => img.getAttribute("loading"))).toEqual(GALLERY.photos.map((_, index) => (index < eager ? "eager" : "lazy")));
    expect(images.map((img) => img.getAttribute("fetchpriority"))).toEqual(GALLERY.photos.map((_, index) => (index === 0 ? "high" : null)));
  });

  it("works the first row out from the same sizes its CSS is written from", async () => {
    const { GALLERY_CSS, GALLERY_ROW_SIZES } = await import("@/components/pages/gallery/gallery-css");
    const [phone, tablet, desktop] = GALLERY_ROW_SIZES;
    expect(GALLERY_CSS).toContain(`.gallery-grid { --row: ${phone.row}rem; display: flex; flex-wrap: wrap; gap: ${phone.gap}rem;`);
    expect(GALLERY_CSS).toContain(`@media (min-width: ${tablet.from}rem) { .gallery-grid { --row: ${tablet.row}rem; gap: ${tablet.gap}rem; } }`);
    expect(GALLERY_CSS).toContain(`@media (min-width: ${desktop.from}rem) { .gallery-grid { --row: ${desktop.row}rem; } }`);
    expect(desktop.gap).toBe(tablet.gap);
  });

  it("asks for no lightbox-sized file in the page itself: only the links name one", async () => {
    const root = await grid("placeholder");
    const sources = [...root.querySelectorAll("img, source")].map((element) => element.getAttribute("src") ?? element.getAttribute("srcset"));
    expect(sources.length).toBeGreaterThan(0);
    expect(sources.filter((source) => source?.includes("-xl."))).toEqual([]);
  });

  it("has no badge once published, and draws nothing when hidden", async () => {
    expect((await grid("published")).querySelectorAll("[data-placeholder-badge]")).toHaveLength(0);
    expect((await grid("hidden")).innerHTML).toBe("");
  });

  it("brings its CSS with it: flat, in the components layer, the brand's variables and no raw colour", async () => {
    const { GALLERY_CSS } = await import("@/components/pages/gallery/gallery-css");
    expect(GALLERY_CSS).toContain("@layer components");
    expect(GALLERY_CSS).not.toMatch(/(^|[\s,{;])&/);
    expect(GALLERY_CSS).not.toMatch(/#[0-9a-f]{3,8}\b/i);
    expect((await grid("placeholder")).querySelector("style")?.textContent).toBe(GALLERY_CSS);
  });
});

describe("the /gallery page", () => {
  async function page(show: boolean): Promise<HTMLElement> {
    flag.show = show;
    vi.resetModules();
    const { default: Page } = await import("@/app/(pages)/gallery/page");
    return render(<Page />);
  }

  it("in production, with no photo published, is the stub (D24): no grid, no photo, no stand-in", async () => {
    const root = await page(false);
    expect(root.querySelector("main")?.hasAttribute("data-stub")).toBe(true);
    expect(root.querySelector(".gallery-grid")).toBeNull();
    expect(root.innerHTML).not.toContain("images/gallery/");
    expect(root.innerHTML).not.toContain("PLACEHOLDER");
  });

  it("in a build that shows placeholders, is the intro and then the grid", async () => {
    const root = await page(true);
    expect(root.querySelector("main")?.hasAttribute("data-stub")).toBe(false);
    expect(root.querySelectorAll(".gallery-item")).toHaveLength(GALLERY.photos.length);
  });
});

describe("GalleryLoader", () => {
  let container: HTMLDivElement;
  let readyState: DocumentReadyState;

  beforeEach(() => {
    readyState = "loading";
    vi.spyOn(document, "readyState", "get").mockImplementation(() => readyState);
    container = document.createElement("div");
    container.innerHTML = `<ul id="grid"><li><a href="/images/gallery/a-xl.webp"><img alt="A"></a></li><li><a href="/images/gallery/b-xl.webp"><img alt="B"></a></li></ul>`;
    document.body.append(container);
  });

  afterEach(() => {
    cleanup();
    container.remove();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  async function mount(gridId = "grid") {
    const { GalleryLoader } = await import("@/components/pages/gallery/GalleryLoader");
    return mountWith(<GalleryLoader gridId={gridId} />, { container: container.appendChild(document.createElement("div")) });
  }

  const settle = () => act(async () => {
    for (let i = 0; i < 5; i += 1) await Promise.resolve();
  });

  function click(link: Element, init: MouseEventInit = {}): MouseEvent {
    const event = new MouseEvent("click", { bubbles: true, cancelable: true, button: 0, ...init });
    link.dispatchEvent(event);
    return event;
  }

  it("renders nothing of its own", async () => {
    expect((await mount()).container.innerHTML).toBe("");
  });

  it("brings the lightbox after the window's load, not before, set up on the grid", async () => {
    await mount();
    await settle();
    expect(chunk.setupLightbox).not.toHaveBeenCalled();

    readyState = "complete";
    window.dispatchEvent(new Event("load"));
    await settle();
    expect(chunk.setupLightbox).toHaveBeenCalledOnce();
    expect(chunk.setupLightbox.mock.calls[0][0]).toBe(document.getElementById("grid"));
  });

  it("brings it at once when the page has already loaded", async () => {
    readyState = "complete";
    await mount();
    await settle();
    expect(chunk.setupLightbox).toHaveBeenCalledOnce();
  });

  it("opens a thumbnail's photo in the lightbox, the link's own way kept back", async () => {
    readyState = "complete";
    await mount();
    await settle();
    const link = container.querySelectorAll("a")[1];
    const event = click(link.querySelector("img")!);
    await settle();
    expect(event.defaultPrevented).toBe(true);
    expect(chunk.open).toHaveBeenCalledWith(link);
  });

  it("on a click before the chunk has come, brings it at once and opens the photo when it lands", async () => {
    await mount();
    const link = container.querySelector("a")!;
    const event = click(link);
    expect(event.defaultPrevented).toBe(true);
    await settle();
    expect(chunk.setupLightbox).toHaveBeenCalledOnce();
    expect(chunk.open).toHaveBeenCalledWith(link);
  });

  it("leaves a click with a modifier key, or with another button, to the browser", async () => {
    readyState = "complete";
    await mount();
    await settle();
    const link = container.querySelector("a")!;
    for (const init of [{ ctrlKey: true }, { metaKey: true }, { shiftKey: true }, { altKey: true }, { button: 1 }]) {
      const navigated = watchNavigation();
      click(link, init);
      expect(navigated(), JSON.stringify(init)).toBe(true);
    }
    expect(chunk.open).not.toHaveBeenCalled();
  });

  it("ignores a click in the grid that is not on a thumbnail", async () => {
    readyState = "complete";
    await mount();
    await settle();
    const navigated = watchNavigation();
    click(document.getElementById("grid")!);
    expect(navigated()).toBe(true);
  });

  /** Keeps a link's own way (a navigation jsdom cannot do) out of the test, and says whether it was taken. */
  function watchNavigation(): () => boolean {
    let navigated = false;
    const onClick = (event: MouseEvent) => {
      if (!event.defaultPrevented) navigated = true;
      event.preventDefault();
    };
    // Listening on the window, after the grid's own listener has had its say.
    window.addEventListener("click", onClick);
    return () => {
      window.removeEventListener("click", onClick);
      return navigated;
    };
  }

  it("reports a chunk that fails after load, and leaves the thumbnails plain links", async () => {
    const reported = vi.fn();
    vi.stubGlobal("reportError", reported);
    const failure = new Error("offline");
    chunk.setupLightbox.mockImplementation(() => {
      throw failure;
    });
    readyState = "complete";
    await mount();
    await settle();
    expect(reported).toHaveBeenCalledWith(failure);

    const navigated = watchNavigation();
    click(container.querySelector("a")!);
    expect(navigated(), "the link opened its large WebP").toBe(true);
    expect(chunk.open).not.toHaveBeenCalled();
  });

  it("when the chunk fails on a click, sends that click on to the large WebP", async () => {
    vi.stubGlobal("reportError", vi.fn());
    chunk.setupLightbox.mockImplementation(() => {
      throw new Error("offline");
    });
    await mount();
    const link = container.querySelector("a")!;
    const replayed = vi.spyOn(link, "click");
    const navigated = watchNavigation();
    const first = click(link);
    await settle();
    expect(first.defaultPrevented, "held back until the chunk answered").toBe(true);
    expect(replayed).toHaveBeenCalledOnce();
    expect(navigated(), "the replayed click went its own way").toBe(true);
  });

  it("takes the lightbox away when it unmounts, and stops listening", async () => {
    readyState = "complete";
    const { unmount } = await mount();
    await settle();
    unmount();
    expect(chunk.undo).toHaveBeenCalledOnce();
    const navigated = watchNavigation();
    click(container.querySelector("a")!);
    expect(navigated()).toBe(true);
  });

  it("does nothing on a page without the grid", async () => {
    readyState = "complete";
    await mount("missing");
    await settle();
    expect(chunk.setupLightbox).not.toHaveBeenCalled();
  });
});
