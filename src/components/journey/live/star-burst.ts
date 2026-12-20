/**
 * The star burst on a reached badge (DESIGN.md §6). The stars are made when it bursts and removed when
 * they have faded, so the page carries none until then; they animate transform and opacity only.
 * Their flights were worked out beforehand (lib/journey/burst.ts) and play as Web Animations, so a
 * burst only writes: a tween library would read each new star's style, and for an `<svg>` lay out
 * the page as well, once per star, mid-scroll.
 */
import type { StarFlight } from "@/lib/journey/burst";
import { STAR_SYMBOL_ID } from "../sprite-ids";

const SVG = "http://www.w3.org/2000/svg";
/** globals.css places it in the middle of the badge. */
const BURST_CLASS = "journey-burst";

function makeStar(red: boolean): SVGSVGElement {
  const star = document.createElementNS(SVG, "svg");
  star.setAttribute("viewBox", "0 0 24 24");
  star.setAttribute("aria-hidden", "true");
  star.setAttribute("class", `${BURST_CLASS} ${red ? "fill-red" : "fill-gold"}`);
  const use = document.createElementNS(SVG, "use");
  use.setAttribute("href", `#${STAR_SYMBOL_ID}`);
  star.append(use);
  return star;
}

/** Bursts `flights` out of `badge`: all the stars go in at once, and each goes when its flight ends. */
export function burst(badge: HTMLElement, flights: readonly StarFlight[]): void {
  const stars = flights.map((flight) => makeStar(flight.red));
  badge.append(...stars);
  stars.forEach((star, index) => {
    const { keyframes, timing } = flights[index];
    star.animate([...keyframes], timing).onfinish = () => star.remove();
  });
}

/** Removes any stars still flying (the live Journey is reverting). */
export function clearBursts(within: Element): void {
  for (const star of within.querySelectorAll(`.${BURST_CLASS}`)) star.remove();
}
