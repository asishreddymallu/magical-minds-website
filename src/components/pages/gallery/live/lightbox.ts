/**
 * The gallery's lightbox (docs/PLAN.md, Phase 7d): the lazy chunk GalleryLoader brings after `load`. A
 * native modal <dialog>, built here once the chunk lands, so it exists only where JavaScript does:
 * - `showModal()` makes the page behind it inert and closes on Escape; Tab is kept inside (sheet-dom's
 *   `trapTab`, as the mobile menu does), and focus goes back to the thumbnail that opened it.
 * - The arrow keys, the Previous and Next buttons and a sideways swipe step through the photos, round the
 *   ends; a finger moving mostly up or down is not a swipe (lib/gallery/lightbox.ts). "3 of 12" and the
 *   photo's alt text are announced politely after each step, and read as the dialog's description when it opens.
 * - The page cannot scroll behind it: Lenis stops and the root is locked while it is open (sheet-dom's `lockScroll`).
 * - A step slides the photo in from its side, except under reduced motion, where it is simply there.
 * - The photo is the xl size (1,600px on its long side, D30), asked for only when it is shown: AVIF where
 *   the browser takes it, the WebP the thumbnail links to otherwise. Its box is the thumbnail's shape,
 *   filled with the photo's average colour until it loads, so nothing moves when it does.
 * No URL changes (D28). `undo` takes all of it away again.
 */
import { h, whenStyled } from "@/components/home/live/dom";
import { lockScroll, trapTab } from "@/components/layout/sheet-dom";
import { currentLenis } from "@/components/providers/scroll-coordination";
import { LIGHTBOX } from "@/content/lightbox";
import { avifOf, keyStep, photoCount, swipeStep, wrapIndex, type Step } from "@/lib/gallery/lightbox";
import "./lightbox.css";

export interface Lightbox {
  /** Shows the photo this thumbnail links to. */
  open(link: HTMLAnchorElement): void;
  /** Closes it if open, and removes the dialog and everything it added to the page. */
  undo(): void;
}

/** The custom property lightbox.css sets on the dialog: the sign its styles have arrived. */
const STYLED = "--lightbox";
const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";
/** DESIGN.md §6: `base`, with the entrances' ease-out-expo. */
const SLIDE: KeyframeAnimationOptions = { duration: 300, easing: "cubic-bezier(0.16, 1, 0.3, 1)" };
/** How far a photo slides in from (rem): enough to read as a step, not a page turn. */
const SLIDE_REM = 2;
const ICONS = { close: "M6 6l12 12M18 6 6 18", previous: "m15 5-7 7 7 7", next: "m9 5 7 7-7 7" };

function iconButton(className: string, label: string, path: string): HTMLButtonElement {
  const button = h("button", { type: "button", class: className, "aria-label": label });
  button.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="${path}"/></svg>`;
  return button;
}

export function setupLightbox(grid: HTMLElement, report: (error: unknown) => void): Lightbox {
  const links = [...grid.querySelectorAll<HTMLAnchorElement>("a[href]")];
  const figure = h("figure", { class: "lightbox-figure" });
  const count = h("p", { class: "lightbox-count", id: "lightbox-count", "aria-live": "polite" });
  const close = iconButton("lightbox-close", LIGHTBOX.close, ICONS.close);
  const previous = iconButton("lightbox-step lightbox-previous", LIGHTBOX.previous, ICONS.previous);
  const next = iconButton("lightbox-step lightbox-next", LIGHTBOX.next, ICONS.next);
  // Close comes first, so it is where showModal() puts focus; Lenis leaves the dialog's own scrolling alone.
  const dialog = h(
    "dialog",
    { class: "lightbox", "aria-label": LIGHTBOX.label, "aria-describedby": count.id, "data-lenis-prevent": "" },
    close,
    figure,
    previous,
    next,
    count,
  );
  grid.after(dialog);
  for (const link of links) link.setAttribute("aria-haspopup", "dialog");

  let index = 0;
  let opener: HTMLAnchorElement | null = null;
  let unlock: (() => void) | null = null;
  let cancelWait: (() => void) | null = null;
  let frame = 0;
  let touch: { id: number; x: number; y: number } | null = null;
  let pressed: EventTarget | null = null;

  const show = (to: number, step: Step) => {
    index = to;
    const link = links[to];
    const thumbnail = link.querySelector("img");
    const width = Number(thumbnail?.getAttribute("width")) || 1;
    const height = Number(thumbnail?.getAttribute("height")) || 1;
    const alt = thumbnail?.alt ?? "";
    const photo = h("img", { src: link.href, alt, width: String(width), height: String(height), decoding: "async" });
    figure.style.setProperty("--ratio", String(width / height));
    figure.style.backgroundColor = link.parentElement?.style.backgroundColor ?? "";
    // A new <img> each time: one whose src changed would show the last photo, stretched, until the next arrived.
    figure.replaceChildren(h("picture", {}, h("source", { type: "image/avif", srcset: avifOf(link.href) }), photo));
    // The photo is not focusable, so a screen reader hears what it shows here; the eye has the photo.
    count.replaceChildren(photoCount(to, links.length, LIGHTBOX.of), h("span", { class: "sr-only" }, alt && `. ${alt}`));
    if (step !== 0 && !window.matchMedia(REDUCED_MOTION).matches) {
      figure.animate([{ transform: `translateX(${step * SLIDE_REM}rem)`, opacity: 0 }, { transform: "none", opacity: 1 }], SLIDE);
    }
  };
  const go = (step: Step) => {
    if (step !== 0) show(wrapIndex(index, step, links.length), step);
  };

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === "Tab") {
      trapTab(event, dialog);
      return;
    }
    // Alt+Left and the like are the browser's (Back, Forward).
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const step = keyStep(event.key);
    if (step === 0) return;
    event.preventDefault();
    go(step);
  };
  // The dim space around the photo closes it, as Escape and the Close button do: pressed and let go
  // there. A drag from the photo or a button that ends off it also clicks the dialog, and is not a close.
  const onClick = (event: MouseEvent) => {
    if (event.target === dialog && pressed === dialog) dialog.close();
  };
  const onPointerDown = (event: PointerEvent) => {
    pressed = event.target;
    // A second finger is a pinch, not a swipe; a mouse never swipes.
    touch = event.isPrimary && event.pointerType !== "mouse" ? { id: event.pointerId, x: event.clientX, y: event.clientY } : null;
  };
  const onPointerUp = (event: PointerEvent) => {
    if (touch?.id !== event.pointerId) return;
    const step = swipeStep(event.clientX - touch.x, event.clientY - touch.y);
    touch = null;
    go(step);
  };
  // The browser took the gesture over (a scroll or a zoom): it was not a swipe.
  const onPointerCancel = () => {
    touch = null;
  };
  // `close` comes a task after the dialog shuts. By then the visitor may have moved on (Tab, a click):
  // focus goes back to the thumbnail only if nothing has it yet (Safari leaves it on the body). A late
  // one that finds the lightbox opening again is not for this opening (open() let the last lock go).
  const onClose = () => {
    if (dialog.open || frame !== 0) return;
    unlock?.();
    unlock = null;
    const active = document.activeElement;
    if (!active || active === document.body || dialog.contains(active)) opener?.focus();
    opener = null;
  };
  // What went wrong is reported, and the link does what it does without JavaScript.
  const fallBack = (error: unknown, link: HTMLAnchorElement) => {
    report(error);
    window.location.assign(link.href);
  };
  const onCloseClick = () => dialog.close();
  const onPrevious = () => go(-1);
  const onNext = () => go(1);

  dialog.addEventListener("keydown", onKeyDown);
  dialog.addEventListener("click", onClick);
  dialog.addEventListener("pointerdown", onPointerDown);
  dialog.addEventListener("pointerup", onPointerUp);
  dialog.addEventListener("pointercancel", onPointerCancel);
  dialog.addEventListener("close", onClose);
  close.addEventListener("click", onCloseClick);
  previous.addEventListener("click", onPrevious);
  next.addEventListener("click", onNext);

  return {
    open(link) {
      const at = links.indexOf(link);
      if (at < 0 || dialog.open || frame !== 0) return;
      cancelWait?.();
      // Its stylesheet comes with the chunk, a moment after the script: an unstyled dialog never shows.
      // If the styles never come, the link does what it does without JavaScript.
      cancelWait = whenStyled(
        dialog,
        STYLED,
        () => {
          cancelWait = null;
          opener = link;
          show(at, 0);
          unlock?.();
          unlock = lockScroll(currentLenis());
          // showModal() restyles the whole page (it turns inert) before it moves focus. Done in the frame
          // that draws the dialog, that work is not added to the click's own task (at 4× CPU, 26 ms
          // as one task; about half that each, split).
          frame = requestAnimationFrame(() => {
            frame = 0;
            try {
              dialog.showModal();
            } catch (error) {
              onClose();
              fallBack(error, link);
            }
          });
        },
        (error) => {
          cancelWait = null;
          fallBack(error, link);
        },
      );
    },
    undo() {
      cancelWait?.();
      cancelAnimationFrame(frame);
      frame = 0;
      if (dialog.open) dialog.close();
      onClose();
      dialog.remove();
      for (const link of links) link.removeAttribute("aria-haspopup");
    },
  };
}
