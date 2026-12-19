import { stillPath, stillSize, stillSrcSet } from "@/lib/abacus/still";

const WIDE_MEDIA = "(min-width: 768px)";

/**
 * The still picture of the 3D abacus, showing the intro value, for the paths without 3D that CSS picks
 * before the first paint: reduced motion, a low-end device, no JavaScript (docs/PLAN.md, D1). WebGL
 * failing later keeps the SVG abacus instead. AVIF, then WebP; a 5-rod crop for phones and a 9-rod
 * one from 768px, like the live abacus.
 *
 * Prebuilt, art-directed files in a plain <picture>: next/image has nothing left to optimise.
 * `loading="lazy"`: on the live path (failed WebGL included) CSS hides it (display: none), and the
 * browser never fetches a hidden lazy image. Decorative (empty alt): the readout beside it says the value.
 */
export function AbacusStill() {
  const wide = stillSize("wide");
  const phone = stillSize("phone");
  return (
    <picture>
      <source media={WIDE_MEDIA} type="image/avif" srcSet={stillSrcSet("wide", "avif")} {...wide} />
      <source media={WIDE_MEDIA} type="image/webp" srcSet={stillSrcSet("wide", "webp")} {...wide} />
      <source type="image/avif" srcSet={stillSrcSet("phone", "avif")} {...phone} />
      <img
        src={stillPath("phone", 1, "webp")}
        srcSet={stillSrcSet("phone", "webp")}
        {...phone}
        alt=""
        loading="lazy"
        decoding="async"
        className="size-full object-contain"
      />
    </picture>
  );
}
