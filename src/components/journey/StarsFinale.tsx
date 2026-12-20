import { JOURNEY } from "@/content/journey";
import { FRAME_SETS, posterSource, posterSrcSet } from "@/lib/journey/frames";

/**
 * The most the poster can be wide in each layout (globals.css, "The Stars finale"; measured from 320
 * to 3840px), for the browser to choose a file by, never one smaller than it shows:
 *   - from 1024px, the copy column, which the page's 80rem stops at 461.8px (29rem);
 *   - on tablets, the copy and work columns: 90vw, less the badge's column and the gaps (4.75rem);
 *   - on phones, the page less its padding, 2.5rem up to 400px and 10vw beyond (never more).
 * Less than that when a short screen makes the square smaller, so these never understate it.
 */
const POSTER_SIZES = "(min-width: 64rem) 29rem, (min-width: 48rem) calc(90vw - 4.75rem), calc(100vw - 2.5rem)";

/**
 * The Stars finale (docs/PLAN.md, Phase 5d), under the Stars level's sum: the abacus at 1,764 bursts
 * into gold stardust that gathers into the logo. The live Journey plays it frame by frame on the
 * canvas as the visitor scrolls (live/stars-finale.ts). Everyone else gets the poster, its last frame:
 * CSS picks it before the first paint for reduced motion, no JavaScript and low-end devices, and the
 * live Journey for Save-Data, a browser without AVIF or frames that fail to load (data-poster).
 * The poster is lazy: hidden (display: none) while the canvas shows, it is never fetched then.
 * The track is a screen taller than the square from 1024px, for the square to hold still in.
 */
export function StarsFinale() {
  const side = FRAME_SETS.wide.size;
  return (
    <div className="stars-finale">
      <div className="stars-finale-track">
        <div className="stars-finale-frame">
          <canvas className="stars-finale-canvas" role="img" aria-label={JOURNEY.finaleLabel} />
          <picture className="stars-finale-poster">
            <source type="image/avif" srcSet={posterSrcSet("avif")} sizes={POSTER_SIZES} />
            <img
              src={posterSource(side, "webp")}
              srcSet={posterSrcSet("webp")}
              sizes={POSTER_SIZES}
              width={side}
              height={side}
              alt={JOURNEY.finaleAlt}
              loading="lazy"
              decoding="async"
            />
          </picture>
        </div>
      </div>
    </div>
  );
}
