import { SITE_NAME } from "@/content/site";

/**
 * The link previews (docs/PLAN.md, Phase 7): one card per page, drawn by `npm run capture:og`
 * (tests/capture/og-images.capture.ts) into public/og/ and named in each page's metadata
 * (src/lib/seo/metadata.ts). Plain files, on purpose: `next/og` routes put async-module support and an
 * extra chunk into every page's JS (its WebAssembly is an async module), and even static
 * `opengraph-image.png` files, being metadata routes, split the shared chunks once more: together
 * 1.3 KB of JS before `load` on the home page (7a as built).
 */

/** The size every link preview uses (Open Graph's recommended 1.91:1). */
export const OG_SIZE = { width: 1200, height: 630 } as const;

/** Each card's file at most (docs/PLAN.md, Phase 7, "Budgets"): WhatsApp skips pictures much larger. */
export const OG_MAX_BYTES = 300 * 1024;

/** What a card shows of a page (src/content/pages.ts). */
export interface OgCopy {
  eyebrow: string;
  headline: string;
}

/** The Outfit files (scripts/fonts, OFL) and the 512px logo, each base64-encoded. */
export interface OgAssets {
  outfitSemiBold: string;
  outfitExtraBold: string;
  logo: string;
}

/** The cards' folder, under public/ and at the site's root. */
export const OG_FOLDER = "og";

/** FNV-1a, 32 bits, as 8 hex digits: a short, stable fingerprint of a card's words. */
export function fingerprint(text: string): string {
  let hash = 0x811c9dc5;
  for (let index = 0; index < text.length; index += 1) {
    hash ^= text.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, "0");
}

/**
 * A page's card as the site serves it: named for the page, and fingerprinted with the words it shows.
 * A card drawn for older words is then a missing file (src/content/pages.test.ts fails), never a
 * stale picture, and a link preview cached for the old words is not reused for the new.
 */
export function ogImageUrl(path: string, copy: OgCopy): string {
  const name = path === "/" ? "home" : path.slice(1).replaceAll("/", "-");
  return `/${OG_FOLDER}/${name}-${fingerprint(`${copy.eyebrow}\n${copy.headline}`)}.png`;
}

/** The card's alt text: what the picture shows, its words exactly. */
export function ogAlt({ eyebrow, headline }: OgCopy): string {
  return `${eyebrow}: "${headline}", with the ${SITE_NAME} logo, on a starry night sky`;
}

const HTML_ESCAPES: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };

/** Text made safe to place in HTML. */
export function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, (character) => HTML_ESCAPES[character]);
}

/** DESIGN.md §2, written out: the card is drawn outside the site's CSS. */
const NAVY_950 = "#070b3d";
const NAVY_200 = "#bbc2ee";
const GOLD = "#ffd23f";
const RED = "#e5231b";

/** The five-point star of DESIGN.md §5, in a 24 box. */
const STAR_PATH = "M12 1.5l3.09 6.26 6.91 1-5 4.87 1.18 6.88L12 17.27l-6.18 3.24L7 13.63 2 8.76l6.91-1z";

/** A few stars in the night sky, placed by hand so they never touch the words: [x, y, size, colour]. */
const STARS: readonly (readonly [number, number, number, string])[] = [
  [1110, 58, 34, GOLD],
  [1040, 552, 22, GOLD],
  [700, 70, 18, GOLD],
  [1150, 300, 14, RED],
  [620, 560, 14, GOLD],
];

const star = ([x, y, size, colour]: (typeof STARS)[number]) =>
  `<svg width="${size}" height="${size}" viewBox="0 0 24 24" style="position:absolute;left:${x}px;top:${y}px"><path d="${STAR_PATH}" fill="${colour}"/></svg>`;

/**
 * A page's card as a whole HTML document, 1200×630: the night sky of the Journey's end with a gold glow,
 * the eyebrow in gold, the headline in white Outfit, the academy's name under a short gold rule, and the
 * logo on the right.
 */
export function ogCardHtml(copy: OgCopy, assets: OgAssets): string {
  const { width, height } = OG_SIZE;
  return `<!doctype html>
<html lang="en-IN">
<head>
<meta charset="utf-8">
<style>
@font-face { font-family: Outfit; font-weight: 600; src: url(data:font/woff;base64,${assets.outfitSemiBold}) format("woff"); }
@font-face { font-family: Outfit; font-weight: 800; src: url(data:font/woff;base64,${assets.outfitExtraBold}) format("woff"); }
html, body { margin: 0; }
.card {
  position: relative; box-sizing: border-box; width: ${width}px; height: ${height}px; overflow: hidden;
  display: flex; align-items: center; padding: 0 80px; font-family: Outfit;
  background-color: ${NAVY_950};
  background-image: radial-gradient(circle at 82% 50%, rgba(255, 210, 63, 0.22), rgba(7, 11, 61, 0) 46%);
}
.words { display: flex; flex-direction: column; width: 690px; }
.eyebrow { font-size: 30px; font-weight: 600; letter-spacing: 3px; color: ${GOLD}; text-transform: uppercase; }
.headline { margin-top: 24px; font-size: 78px; font-weight: 800; line-height: 1.06; letter-spacing: -1.5px; color: #ffffff; }
.site { display: flex; align-items: center; margin-top: 44px; font-size: 28px; font-weight: 600; color: ${NAVY_200}; }
.site::before { content: ""; width: 56px; height: 4px; margin-right: 18px; border-radius: 2px; background-color: ${GOLD}; }
.logo { position: absolute; right: 90px; top: 150px; width: 330px; height: 330px; }
</style>
</head>
<body>
<main class="card">
${STARS.map(star).join("\n")}
<div class="words">
<div class="eyebrow">${escapeHtml(copy.eyebrow)}</div>
<div class="headline">${escapeHtml(copy.headline)}</div>
<div class="site">${escapeHtml(SITE_NAME)}</div>
</div>
<img class="logo" src="data:image/png;base64,${assets.logo}" alt="">
</main>
</body>
</html>`;
}
