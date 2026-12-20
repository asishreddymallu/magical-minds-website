/**
 * The desktop Journey's sky (docs/PLAN.md, Phase 5c): one sticky sky behind the levels, five layers
 * from morning to deep night crossfading by opacity as the visitor scrolls (DESIGN.md §2). Pure, so
 * the motion chunk only measures the page on a refresh and writes the opacities this gives.
 *
 * A sky fades in over the one before it across the scroll between the last level under the old sky
 * and the first under the new one, each centred on the screen in turn, so a level's text always has
 * its own sky behind it, or a blend of two skies of its own tone. The one fade from a day sky to a
 * night sky, where the text changes from navy to white, happens inside the night beat while no text
 * is on the screen: text never sits on a mid-tone.
 */

/** The Journey's skies, from morning to deep night (DESIGN.md §2, the day → night gradient). */
export const SKIES = ["ivory", "sky", "dusk", "navy-800", "navy-950"] as const;
export type Sky = (typeof SKIES)[number];

/** The stars come out a step per night sky: as faint as the static levels' on navy-800, twice that on navy-950. */
export const STARS_PER_NIGHT_SKY = 0.45;

/** A stretch of scroll, in px from the top of the page. */
export interface Span {
  readonly from: number;
  readonly to: number;
}

/** A level as the sky sees it: its sky's place in SKIES, and the scroll at which it is centred on the screen. */
export interface SkyLevel {
  readonly sky: number;
  readonly centre: number;
}

/** The sky at one scroll position: each layer's opacity, bottom first, and the stars'. */
export interface SkyFrame {
  readonly layers: readonly number[];
  readonly stars: number;
}

const NEVER: Span = { from: Number.POSITIVE_INFINITY, to: Number.POSITIVE_INFINITY };
const ALWAYS: Span = { from: Number.NEGATIVE_INFINITY, to: Number.NEGATIVE_INFINITY };

/**
 * Where each sky fades in: fades[k] brings in SKIES[k + 1] over SKIES[k]. `levels` are in page order,
 * their skies never going back towards morning; `night` is the stretch of the night beat with no
 * text on the screen, where the first night sky (SKIES[firstNight]) fades in. A sky no level has
 * never fades in; one the first level is under is in from the start.
 */
export function skyFades(levels: readonly SkyLevel[], night: Span, firstNight: number): Span[] {
  return SKIES.slice(1).map((_, index) => {
    const sky = index + 1;
    const first = levels.findIndex((level) => level.sky >= sky);
    if (first === -1) return NEVER;
    if (first === 0) return ALWAYS;
    return sky === firstNight ? night : { from: levels[first - 1].centre, to: levels[first].centre };
  });
}

/** How far through `span` the scroll is, 0 to 1; a span of no length switches at its end. */
function fadeProgress(scroll: number, { from, to }: Span): number {
  if (to <= from) return scroll >= to ? 1 : 0;
  return Math.min(1, Math.max(0, (scroll - from) / (to - from)));
}

/**
 * The sky at `scroll`. Each layer lies over the ones before it, so only the top opaque layer and the
 * one fading in over it need painting: the layers under an opaque one are 0.
 */
export function skyAt(scroll: number, fades: readonly Span[], firstNight: number): SkyFrame {
  const fadedIn = fades.map((fade) => fadeProgress(scroll, fade));
  const layers = [1, ...fadedIn];
  let opaque = 0;
  for (let layer = 1; layer < layers.length; layer++) if (layers[layer] >= 1) opaque = layer;
  const nights = fadedIn.slice(firstNight - 1).reduce((sum, progress) => sum + progress, 0);
  return { layers: layers.map((opacity, layer) => (layer < opaque ? 0 : opacity)), stars: nights * STARS_PER_NIGHT_SKY };
}
