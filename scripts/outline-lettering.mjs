/**
 * Turns the site's big decorative lettering into SVG outlines:
 * - the hero's giant "MAGICAL / MINDS" → src/components/home/lettering-outlines.ts
 * - the loader's brand ring "Magical Minds · Abacus Academy ·" → src/components/loader/ring-outline.ts
 *
 * Why outlines: Chrome counts painted text, even text inside an SVG <clipPath> or on a <textPath>, as an
 * LCP candidate, and both of these beat the H1 on phones. Plain <path>s never count (docs/PLAN.md, Phase 4).
 *
 * Usage: `node scripts/outline-lettering.mjs`. It reads the static Outfit WOFFs vendored in scripts/fonts
 * (ExtraBold 800 and SemiBold 600, latin, from @fontsource/outfit 5.3.1, under the SIL OFL in
 * scripts/fonts/OFL.txt); pass another folder as the first argument to use other copies. It uses the
 * fontkit copy that ships inside Next, so it adds no dependencies. (Next's own woff2 is a variable font,
 * which that fontkit cannot instance.) Run it again whenever HERO.lettering or the brand line changes:
 * unit tests check they match.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const fontkit = require("next/dist/compiled/@next/font/dist/fontkit").default;

const VENDORED_FONTS = join(dirname(fileURLToPath(import.meta.url)), "fonts");

/** The hero lettering. LINES must equal HERO.lettering in src/content/home.ts. */
const HERO_LETTERING = {
  output: "src/components/home/lettering-outlines.ts",
  font: { file: "outfit-latin-800-normal.woff", style: "ExtraBold" },
  lines: ["MAGICAL", "MINDS"],
  view: { width: 1000, height: 620 },
  /** "MAGICAL", the longer line, then spans about 960 of the 1000 units. */
  fontSize: 218,
  letterSpacing: -5,
  baselines: [200, 600],
};

/** The loader's ring: the brand line on a circle, spaced so it goes exactly once around. */
const LOADER_RING = {
  output: "src/components/loader/ring-outline.ts",
  font: { file: "outfit-latin-600-normal.woff", style: "SemiBold" },
  text: "Magical Minds · Abacus Academy ·",
  view: 200,
  centre: 100,
  radius: 82,
  fontSize: 17,
};

function openOutfit(dir, { file, style }) {
  const font = fontkit(readFileSync(join(dir, file)));
  const isStyle = font.familyName === `Outfit ${style}` || (font.familyName === "Outfit" && font.subfamilyName === style);
  if (!isStyle) throw new Error(`${file} is "${font.familyName} ${font.subfamilyName}", not static Outfit ${style}.`);
  return font;
}

const round = (value) => Math.round(value * 10) / 10;

/** A path's SVG data with every number at one decimal (fontkit prints full precision). */
const toPathData = (path) => path.toSVG().replace(/-?\d+\.\d+/g, (number) => String(round(Number(number))));

/** Each glyph's left edge (its origin), laid out from x = 0 with the letter-spacing applied. */
function glyphOrigins(run, scale, letterSpacing) {
  let x = 0;
  return run.positions.map((position) => {
    const origin = x + position.xOffset * scale;
    x += position.xAdvance * scale + letterSpacing;
    return origin;
  });
}

/** One line of the hero lettering, its ink centred in the viewBox, on its baseline. */
function heroLine(font, line, baseline) {
  const { fontSize, letterSpacing, view } = HERO_LETTERING;
  const scale = fontSize / font.unitsPerEm;
  const run = font.layout(line);
  const origins = glyphOrigins(run, scale, letterSpacing);
  // Centre the ink itself: side-bearings would push the word off-centre by a few units.
  const inkLeft = Math.min(...run.glyphs.map((glyph, i) => origins[i] + glyph.path.bbox.minX * scale));
  const inkRight = Math.max(...run.glyphs.map((glyph, i) => origins[i] + glyph.path.bbox.maxX * scale));
  const shift = (view.width - (inkLeft + inkRight)) / 2;

  return run.glyphs
    .map((glyph, index) => {
      const left = shift + origins[index];
      const { yOffset } = run.positions[index];
      return toPathData(
        glyph.path.mapPoints((px, py) => [round(left + px * scale), round(baseline - (py + yOffset) * scale)]),
      );
    })
    .join("");
}

/**
 * The brand line on the ring, set as SVG's <textPath textLength lengthAdjust="spacing"> would: from
 * the circle's left, clockwise over the top, every character with the same extra space after it so the
 * line goes exactly once around, each glyph upright on the tangent at its midpoint, baseline on the
 * circle. Each distinct glyph is drawn once (centred on x = 0, baseline on y = 0) and placed by turning
 * it round the centre from the top of the circle: a third of the size of one long path.
 */
function ringGlyphs(font) {
  const { text, radius, fontSize } = LOADER_RING;
  const circumference = Math.floor(2 * Math.PI * radius);
  const scale = fontSize / font.unitsPerEm;
  const run = font.layout(text);
  const advances = run.positions.map((position) => position.xAdvance * scale);
  const natural = advances.reduce((sum, advance) => sum + advance, 0);
  const extra = (circumference - natural) / run.glyphs.length;

  const glyphs = {};
  const placements = [];
  let along = 0;
  run.glyphs.forEach((glyph, index) => {
    const middle = along + advances[index] / 2;
    along += advances[index] + extra;
    const id = `g${glyph.id}`;
    const { yOffset } = run.positions[index];
    const d = toPathData(
      glyph.path.mapPoints((px, py) => [round(px * scale - advances[index] / 2), round(-(py + yOffset) * scale)]),
    );
    if (d === "") return; // a space: nothing to draw, only room
    glyphs[id] = d;
    // The path starts at the left, -90° from the top, and each unit along it turns 1/radius rad.
    const turn = (middle / radius) * (180 / Math.PI) - 90;
    placements.push([id, Math.round(turn * 100) / 100]);
  });
  return { glyphs, placements };
}

function writeHeroLettering(dir) {
  const { output, font: face, lines, view, fontSize, baselines } = HERO_LETTERING;
  const font = openOutfit(dir, face);
  const paths = lines.map((line, index) => heroLine(font, line, baselines[index]));
  writeFileSync(
    output,
    `/**
 * GENERATED by scripts/outline-lettering.mjs: do not edit. Outfit ExtraBold, ${fontSize} units, in a
 * ${view.width}×${view.height} viewBox. Outlines, not text, so the lettering is never an LCP candidate.
 */
export const LETTERING_OUTLINES = {
  lines: ${JSON.stringify(lines)},
  viewBox: { width: ${view.width}, height: ${view.height} },
  paths: [
${paths.map((d) => `    ${JSON.stringify(d)},`).join("\n")}
  ],
} as const;
`,
  );
  console.log(`Wrote ${output}: ${paths.map((d) => d.length).join(" + ")} characters of path data.`);
}

function writeLoaderRing(dir) {
  const { output, font: face, text, view, centre, radius, fontSize } = LOADER_RING;
  const { glyphs, placements } = ringGlyphs(openOutfit(dir, face));
  const glyphLines = Object.entries(glyphs).map(([id, d]) => `    ${id}: ${JSON.stringify(d)},`);
  const placementLines = placements.map(([id, turn]) => `    ["${id}", ${turn}],`);
  writeFileSync(
    output,
    `/**
 * GENERATED by scripts/outline-lettering.mjs: do not edit. Outfit SemiBold, ${fontSize} units, set on a
 * circle (centre ${centre},${centre}, radius ${radius}) in a ${view}×${view} viewBox, spaced to go once around.
 * Outlines, not text, so the ring is never an LCP candidate.
 */
export const RING_OUTLINE = {
  text: ${JSON.stringify(text)},
  viewBox: ${view},
  centre: ${centre},
  radius: ${radius},
  /** Each distinct glyph once, centred on x = 0 with its baseline on y = 0 (y points down). */
  glyphs: {
${glyphLines.join("\n")}
  },
  /**
   * The line in reading order, spaces left out: which glyph, and how far (degrees, clockwise) it is
   * turned round the centre after being set upright at the top of the circle.
   */
  placements: [
${placementLines.join("\n")}
  ],
} as const;
`,
  );
  const size = Object.values(glyphs).reduce((sum, d) => sum + d.length, 0);
  console.log(`Wrote ${output}: ${Object.keys(glyphs).length} glyphs (${size} characters), ${placements.length} placed.`);
}

const dir = process.argv[2] ?? VENDORED_FONTS;
writeHeroLettering(dir);
writeLoaderRing(dir);
