// @vitest-environment jsdom
/**
 * The thank-you's star burst (docs/PLAN.md, Phase 8c): its stars take the outline of the star they burst
 * from (the page draws it, so the form's island never imports Star), and each leaves when its flight ends.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { burstFrom } from "./thank-you-burst";

const OUTLINE = "M12 1.6 14.91 8.6Z";

/** jsdom has no Web Animations: each flight is a fake whose end the test calls. */
function fakeAnimations() {
  const flights: { onfinish: (() => void) | null }[] = [];
  const animate = vi.fn(() => {
    const flight = { onfinish: null as (() => void) | null };
    flights.push(flight);
    return flight;
  });
  Object.defineProperty(Element.prototype, "animate", { configurable: true, value: animate });
  return { animate, flights };
}

function origin(withStar = true): HTMLElement {
  const span = document.createElement("span");
  if (withStar) span.innerHTML = `<svg viewBox="0 0 24 24"><path d="${OUTLINE}"></path></svg>`;
  document.body.append(span);
  return span;
}

afterEach(() => {
  document.body.replaceChildren();
  delete (Element.prototype as Partial<Element>).animate;
});

describe("burstFrom", () => {
  it("bursts stars in the outline of the star it holds, gold and red, each gone when its flight ends", () => {
    const { animate, flights } = fakeAnimations();
    const from = origin();

    burstFrom(from);

    const stars = [...from.querySelectorAll("svg.journey-burst")];
    expect(stars.length).toBeGreaterThan(0);
    expect(animate).toHaveBeenCalledTimes(stars.length);
    for (const star of stars) {
      expect(star.querySelector("path")?.getAttribute("d")).toBe(OUTLINE);
      expect(star.getAttribute("aria-hidden")).toBe("true");
    }
    expect(stars.some((star) => star.classList.contains("fill-red"))).toBe(true);
    expect(stars.some((star) => star.classList.contains("fill-gold"))).toBe(true);

    for (const flight of flights) flight.onfinish?.();
    expect(from.querySelectorAll("svg.journey-burst")).toHaveLength(0);
    // The star it burst from stays.
    expect(from.querySelectorAll("svg")).toHaveLength(1);
  });

  it("bursts nothing from a place with no star", () => {
    const { animate } = fakeAnimations();
    const from = origin(false);

    burstFrom(from);

    expect(from.children).toHaveLength(0);
    expect(animate).not.toHaveBeenCalled();
  });
});
