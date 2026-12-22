/**
 * What the HomeLive chunk's parts share (docs/PLAN.md Phase 6): the game (6b), the odometer and the
 * carousel (6c) each build their DOM here, and each waits until its own stylesheet applies before
 * changing what the server drew, so nothing shows unstyled or moves.
 */
import type { Cancel } from "@/lib/flash/schedule";

/** How often, and how long, to look for a part's styles before leaving the server's page be (ms). */
const STYLE_POLL_MS = 50;
export const STYLE_WAIT_MS = 10_000;

/** An element with these attributes and children. */
export function h<Tag extends keyof HTMLElementTagNameMap>(
  tag: Tag,
  attributes: Record<string, string> = {},
  ...children: (Node | string)[]
): HTMLElementTagNameMap[Tag] {
  const element = document.createElement(tag);
  for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
  element.append(...children);
  return element;
}

/**
 * Runs `then` once `property`, a custom property the part's own CSS sets on `element`, applies: its
 * stylesheet comes with the chunk, a moment after the script. If the styles have not come after
 * STYLE_WAIT_MS, or `then` throws (it runs later than the part's setup, outside the caller's `try`),
 * `fail` gets the error, to report it and put back what the part changed. Returns the cancel.
 */
export function whenStyled(element: HTMLElement, property: string, then: () => void, fail: (error: unknown) => void): Cancel {
  let waited = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const look = () => {
    if (getComputedStyle(element).getPropertyValue(property) !== "") {
      try {
        then();
      } catch (error) {
        fail(error);
      }
    } else if (waited >= STYLE_WAIT_MS) {
      fail(new Error(`The styles that set ${property} did not arrive`));
    } else {
      waited += STYLE_POLL_MS;
      timer = setTimeout(look, STYLE_POLL_MS);
    }
  };
  look();
  return () => clearTimeout(timer);
}
