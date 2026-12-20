/**
 * Encodes the home page's gallery photos (docs/PLAN.md, Phase 6, D18): each original becomes two
 * heights, each in AVIF and WebP, under public/images/gallery/, with a byte cap per file. It also
 * writes src/content/gallery-encoded.ts: every photo's size and average colour, which the strip uses
 * so a photo's box is reserved (and tinted) before it loads.
 *
 * Usage:
 *   npm run encode:gallery
 *     Encodes the originals in content-source/gallery/ (jpg, png, webp, tiff; at least 1,600 px on the
 *     long side; gitignored, because they show children). With none there, it draws the PLACEHOLDER
 *     tiles instead: abstract abacus art in the brand colours, never a stock photo.
 *   npm run encode:gallery -- --placeholders
 *     Draws the PLACEHOLDER tiles too, and keeps them next to the originals.
 *   npm run encode:gallery -- --prune
 *     Keeps only the photos whose originals were encoded in this run (and the tiles, if asked for).
 * A run adds to what src/content/gallery-encoded.ts already lists, because the originals are not in
 * the repository: a machine that holds only some of them must not delete the rest. Encoding real
 * originals drops the PLACEHOLDER tiles. A file in public/images/gallery/ that no listed photo uses
 * is removed, so a replaced photo leaves nothing behind.
 *
 * The heights and byte caps below repeat src/lib/gallery/files.ts, which a plain Node script cannot
 * import; tests/unit/gallery-files.test.ts weighs every file on disk against that module's caps.
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { basename, dirname, extname, join } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const SOURCE_DIR = join(ROOT, "content-source", "gallery");
const OUTPUT_DIR = join(ROOT, "public", "images", "gallery");
const MANIFEST = join(ROOT, "src", "content", "gallery-encoded.ts");

const KB = 1024;
const VARIANTS = {
  s: { height: 416, caps: { avif: 30 * KB, webp: 42 * KB } },
  l: { height: 576, caps: { avif: 50 * KB, webp: 70 * KB } },
};
/** The small size is what the manifest records; the large one has the same shape. */
const RECORDED = "s";
const AVIF_QUALITIES = [56, 50, 45, 40, 35, 30, 25];
const WEBP_QUALITIES = [82, 76, 70, 64, 58, 52, 46, 40];
const MIN_LONG_SIDE = 1600;
const ORIGINAL = /\.(jpe?g|png|webp|tiff?)$/i;
/** The drawn stand-ins, as opposed to the originals. */
const TILE_NAME = /^placeholder-\d+$/;
/** One line of the manifest this script writes. */
const MANIFEST_LINE = /^\s*"([^"]+)": \{ width: (\d+), height: (\d+), color: "(#[0-9a-f]{6})" \},?$/gm;

/** Brand colours only (DESIGN.md §2). */
const BRAND = {
  navy950: "#070b3d",
  navy800: "#0a0f6a",
  navy700: "#18207f",
  navy500: "#3a46b3",
  navy100: "#d5d9f5",
  navy50: "#eef0fb",
  gold: "#ffd23f",
  goldSoft: "#ffe48a",
  red: "#e5231b",
  ivoryDeep: "#f3efe4",
  ivory: "#faf8f3",
  white: "#ffffff",
};

/** Aspect ratios of the eight tiles: portrait, square and landscape, like real photos. */
const TILE_ASPECTS = [3 / 4, 1, 4 / 3, 4 / 5, 3 / 2, 1, 3 / 4, 4 / 3];
const TILE_PALETTES = [
  { from: BRAND.navy800, to: BRAND.navy950, rod: BRAND.goldSoft, bead: BRAND.gold, star: BRAND.navy700 },
  { from: BRAND.ivoryDeep, to: BRAND.ivoryDeep, rod: BRAND.navy800, bead: BRAND.gold, star: BRAND.ivory },
  { from: BRAND.navy100, to: BRAND.navy50, rod: BRAND.navy800, bead: BRAND.gold, star: BRAND.white },
];

const STAR = "M12 1.6 14.91 8.6 22.46 9.2 16.71 14.13 18.47 21.5 12 17.55 5.53 21.5 7.29 14.13 1.54 9.2 9.09 8.6Z";
const BEAD = "M-1 0C-1 -.45 -.6 -.9 -.3 -.9L.3 -.9C.6 -.9 1 -.45 1 0C1 .45 .6 .9 .3 .9L-.3 .9C-.6 .9 -1 .45 -1 0Z";

/** mulberry32, so the tiles come out the same every time. */
function seeded(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const round = (value) => Math.round(value * 10) / 10;

/** One PLACEHOLDER tile: a loose abacus (rods and beads), a big star cropped by an edge, a small red one. */
function tileSvg(index, aspect) {
  const height = VARIANTS.l.height * 2;
  const width = Math.round(height * aspect);
  const random = seeded(index * 7919 + 13);
  const palette = TILE_PALETTES[index % TILE_PALETTES.length];
  const rods = 4 + Math.floor(random() * 3);
  const rodGap = width / (rods + 1);
  /** Half a bead's width: the bead path is 2 units wide, and a bead takes at most 70% of the gap between rods. */
  const beadWidth = Math.min(rodGap * 0.35, height * 0.07);
  const beadHeight = beadWidth * 0.5;
  const shapes = [];
  const star = round(height * (0.5 + random() * 0.25));
  const starX = random() < 0.5 ? -star * 0.25 : width - star * 0.75;
  const starY = random() < 0.5 ? -star * 0.2 : height - star * 0.8;
  shapes.push(`<path d="${STAR}" transform="translate(${round(starX)} ${round(starY)}) scale(${round(star / 24)})" fill="${palette.star}"/>`);
  for (let rod = 1; rod <= rods; rod += 1) {
    const x = round(rod * rodGap);
    shapes.push(`<rect x="${round(x - 5)}" y="${round(height * 0.12)}" width="10" height="${round(height * 0.76)}" rx="5" fill="${palette.rod}" opacity=".55"/>`);
    const beads = 2 + Math.floor(random() * 4);
    const start = height * (0.16 + random() * 0.45);
    for (let bead = 0; bead < beads; bead += 1) {
      shapes.push(`<path d="${BEAD}" transform="translate(${x} ${round(start + bead * beadHeight * 2.1)}) scale(${round(beadWidth)} ${round(beadHeight)})" fill="${palette.bead}"/>`);
    }
  }
  const small = height * 0.07;
  shapes.push(`<path d="${STAR}" transform="translate(${round(width * (0.15 + random() * 0.7))} ${round(height * (0.04 + random() * 0.05))}) scale(${round(small / 24)})" fill="${BRAND.red}"/>`);
  return {
    aspect,
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"><defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${palette.from}"/><stop offset="1" stop-color="${palette.to}"/></linearGradient></defs><rect width="${width}" height="${height}" fill="url(#g)"/>${shapes.join("")}</svg>`,
  };
}

/** The average colour of a picture, as #rrggbb: what shows behind a photo until it has loaded. */
async function averageColour(buffer) {
  const { channels } = await sharp(buffer).resize(16, 16, { fit: "cover" }).removeAlpha().stats();
  const hex = (channel) => Math.round(channel.mean).toString(16).padStart(2, "0");
  return `#${hex(channels[0])}${hex(channels[1])}${hex(channels[2])}`;
}

/** The first quality that fits the cap, best first. */
async function encodeWithin(pipeline, format, cap, name) {
  const qualities = format === "avif" ? AVIF_QUALITIES : WEBP_QUALITIES;
  for (const quality of qualities) {
    const data = await (format === "avif"
      ? pipeline.clone().avif({ quality, effort: 6, chromaSubsampling: "4:2:0" })
      : pipeline.clone().webp({ quality, effort: 5 })
    ).toBuffer();
    if (data.length <= cap) return { data, quality };
  }
  throw new Error(`${name}: even the lowest quality is over ${Math.round(cap / KB)} KB. Crop the photo tighter or simplify it.`);
}

async function encodePhoto(name, input, { checkSize }) {
  const { data, info } = await sharp(input).rotate().toBuffer({ resolveWithObject: true });
  if (checkSize && Math.max(info.width, info.height) < MIN_LONG_SIDE) {
    throw new Error(`${name}: ${info.width}×${info.height} is too small; the long side must be at least ${MIN_LONG_SIDE} px.`);
  }
  const aspect = info.width / info.height;
  const written = [];
  let recorded;
  for (const [variant, { height, caps }] of Object.entries(VARIANTS)) {
    const width = 2 * Math.round((height * aspect) / 2);
    const resized = sharp(data).resize(width, height, { kernel: "lanczos3" });
    for (const format of ["avif", "webp"]) {
      const file = `${name}-${variant}.${format}`;
      const { data: bytes, quality } = await encodeWithin(resized, format, caps[format], file);
      writeFileSync(join(OUTPUT_DIR, file), bytes);
      written.push(file);
      console.log(`  ${file}  ${width}×${height}  q${quality}  ${(bytes.length / KB).toFixed(1)} KB`);
    }
    if (variant === RECORDED) recorded = { width, height };
  }
  return { files: written, record: { ...recorded, color: await averageColour(data) } };
}

/** The photos the manifest already lists, so a run that holds only some originals keeps the rest. */
function readManifest() {
  if (!existsSync(MANIFEST)) return {};
  const records = {};
  for (const [, name, width, height, color] of readFileSync(MANIFEST, "utf8").matchAll(MANIFEST_LINE)) {
    records[name] = { width: Number(width), height: Number(height), color };
  }
  return records;
}

/** Every file a photo's record stands for. */
function filesOf(name) {
  return Object.keys(VARIANTS).flatMap((variant) => ["avif", "webp"].map((format) => `${name}-${variant}.${format}`));
}

async function main() {
  mkdirSync(SOURCE_DIR, { recursive: true });
  mkdirSync(OUTPUT_DIR, { recursive: true });
  const originals = readdirSync(SOURCE_DIR).filter((file) => ORIGINAL.test(file)).sort();
  const existing = readManifest();
  const prune = process.argv.includes("--prune");
  // Tiles are drawn when asked for, or when there is nothing at all yet (a fresh clone with no originals).
  const withTiles = process.argv.includes("--placeholders") || (originals.length === 0 && Object.keys(existing).length === 0);
  const fresh = {};
  let written = 0;

  for (const file of originals) {
    const name = basename(file, extname(file));
    console.log(name);
    const { files, record } = await encodePhoto(name, readFileSync(join(SOURCE_DIR, file)), { checkSize: true });
    written += files.length;
    fresh[name] = record;
  }
  if (withTiles) {
    for (const [index, aspect] of TILE_ASPECTS.entries()) {
      const name = `placeholder-${index + 1}`;
      console.log(`${name} (PLACEHOLDER tile)`);
      const tile = tileSvg(index, aspect);
      const { files, record } = await encodePhoto(name, Buffer.from(tile.svg), { checkSize: false });
      written += files.length;
      fresh[name] = record;
    }
  }

  const records = { ...(prune ? {} : existing), ...fresh };
  // Real photos replace the stand-ins; the tiles stay only when this run drew them.
  if (originals.length > 0 && !withTiles) {
    for (const name of Object.keys(records)) if (TILE_NAME.test(name)) delete records[name];
  }

  const used = new Set(Object.keys(records).flatMap(filesOf));
  for (const stale of readdirSync(OUTPUT_DIR)) {
    if (!used.has(stale)) rmSync(join(OUTPUT_DIR, stale));
  }

  const lines = Object.entries(records)
    .sort(([a], [b]) => a.localeCompare(b, "en", { numeric: true }))
    .map(([name, { width, height, color }]) => `  "${name}": { width: ${width}, height: ${height}, color: "${color}" },`);
  writeFileSync(
    MANIFEST,
    `/**
 * The size and average colour of every encoded gallery photo, at the small size (docs/PLAN.md, Phase 6, D18).
 * Written by \`npm run encode:gallery\` (scripts/encode-gallery.mjs): do not edit it by hand.
 */

export interface EncodedPhoto {
  /** Pixels of the small size; the large size has the same shape. */
  width: number;
  height: number;
  /** The photo's average colour, shown behind it until it loads. */
  color: string;
}

/** Partial: a file name that was never encoded has no entry, and callers must say what happens then. */
export const GALLERY_ENCODED: Readonly<Partial<Record<string, EncodedPhoto>>> = {
${lines.join("\n")}
};
`,
  );
  console.log(`Wrote ${written} files and ${MANIFEST.replace(`${ROOT}/`, "")}, which lists ${Object.keys(records).length} photos.`);
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
