/**
 * The thank-you's star burst (docs/PLAN.md, Phase 8c; DESIGN.md §8, Forms: "a friendly success state
 * with a star burst"), a lazy chunk BookDemoForm brings only once a request is sent, and never under
 * reduced motion. The flights are the Journey's (lib/journey/burst.ts), worked out first and played as
 * Web Animations, transform and opacity only, each star gone when its flight ends. /contact has no
 * Journey sprite, so each star carries the outline of the star it bursts from, copied from the page.
 */
import { burstStars, starFlight } from "@/lib/journey/burst";

const SVG = "http://www.w3.org/2000/svg";
/** globals.css places each star in the middle of the one it bursts from. */
const BURST_CLASS = "journey-burst";
/** The thank-you's star is bigger than a Journey badge: its burst flies further. */
const SPREAD = 1.6;
/** Every thank-you bursts the same way. */
const SEED = 8;

function makeStar(red: boolean, outline: string): SVGSVGElement {
  const star = document.createElementNS(SVG, "svg");
  star.setAttribute("viewBox", "0 0 24 24");
  star.setAttribute("aria-hidden", "true");
  star.setAttribute("class", `${BURST_CLASS} ${red ? "fill-red" : "fill-gold"}`);
  const path = document.createElementNS(SVG, "path");
  path.setAttribute("d", outline);
  star.append(path);
  return star;
}

/**
 * Bursts the stars out of `origin` (positioned), in the outline of the star it holds: all at once, each gone
 * when its flight ends. Without a star there, nothing bursts.
 */
export function burstFrom(origin: HTMLElement): void {
  const outline = origin.querySelector("path")?.getAttribute("d");
  if (!outline) return;
  const flights = burstStars(SEED).map((star) => starFlight({ ...star, x: star.x * SPREAD, y: star.y * SPREAD }));
  const stars = flights.map((flight) => makeStar(flight.red, outline));
  origin.append(...stars);
  stars.forEach((star, index) => {
    const { keyframes, timing } = flights[index];
    star.animate([...keyframes], timing).onfinish = () => star.remove();
  });
}
