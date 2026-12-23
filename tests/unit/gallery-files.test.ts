import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { GALLERY } from "@/content/gallery";
import { GALLERY_ENCODED } from "@/content/gallery-encoded";
import {
  BYTE_CAPS,
  galleryPath,
  PHOTO_NAME,
  VARIANT_HEIGHT,
  XL_LONG_SIDE,
  xlSize,
  type GalleryFormat,
  type GalleryVariant,
} from "@/lib/gallery/files";

const PUBLIC = join(process.cwd(), "public");
const VARIANTS: GalleryVariant[] = ["s", "l", "xl"];
const FORMATS: GalleryFormat[] = ["avif", "webp"];

describe("gallery files (docs/PLAN.md, Phase 6, D18; Phase 7, D30)", () => {
  it("has every size in both formats for every encoded photo, each within its byte cap", () => {
    for (const file of Object.keys(GALLERY_ENCODED)) {
      for (const variant of VARIANTS) {
        for (const format of FORMATS) {
          const path = join(PUBLIC, galleryPath(file, variant, format));
          expect(existsSync(path), path).toBe(true);
          expect(statSync(path).size, `${file}-${variant}.${format}`).toBeLessThanOrEqual(BYTE_CAPS[variant][format]);
        }
      }
    }
  });

  it("holds no file that no photo uses, so a replaced photo leaves nothing behind", () => {
    const expected = new Set(
      Object.keys(GALLERY_ENCODED).flatMap((file) =>
        VARIANTS.flatMap((variant) => FORMATS.map((format) => galleryPath(file, variant, format).split("/").pop()!)),
      ),
    );
    const onDisk = readdirSync(join(PUBLIC, "images", "gallery"));
    expect(onDisk.filter((name) => !expected.has(name))).toEqual([]);
  });

  it("records the small size's height as the encoder wrote it", () => {
    for (const [file, encoded] of Object.entries(GALLERY_ENCODED)) {
      expect(encoded?.height, file).toBe(VARIANT_HEIGHT.s);
    }
  });

  it("encodes the large size at its own height, in the same shape as the small one", async () => {
    const { default: sharp } = await import("sharp");
    for (const [file, encoded] of Object.entries(GALLERY_ENCODED)) {
      const small = await sharp(join(PUBLIC, galleryPath(file, "s", "webp"))).metadata();
      const large = await sharp(join(PUBLIC, galleryPath(file, "l", "webp"))).metadata();
      expect(small.height, `${file} small`).toBe(VARIANT_HEIGHT.s);
      expect(large.height, `${file} large`).toBe(VARIANT_HEIGHT.l);
      expect(small.width, `${file} small width`).toBe(encoded?.width);
      // Same shape: the widths differ only by rounding to an even number of pixels.
      expect(Math.abs((large.width ?? 0) / VARIANT_HEIGHT.l - (small.width ?? 0) / VARIANT_HEIGHT.s), file).toBeLessThan(0.01);
    }
  });

  it("encodes the lightbox's size at 1,600px on the long side, as xlSize works it out from the manifest, in both formats", async () => {
    const { default: sharp } = await import("sharp");
    for (const [file, encoded] of Object.entries(GALLERY_ENCODED)) {
      if (!encoded) throw new Error(`${file} has no record`);
      for (const format of FORMATS) {
        const { width, height } = await sharp(join(PUBLIC, galleryPath(file, "xl", format))).metadata();
        expect({ width, height }, `${file}-xl.${format}`).toEqual(xlSize(encoded));
        expect(Math.max(width ?? 0, height ?? 0), file).toBe(XL_LONG_SIDE);
      }
    }
  });

  it("lists in the content only photos that were encoded", () => {
    for (const photo of GALLERY.photos) expect(Object.keys(GALLERY_ENCODED)).toContain(photo.file);
  });
});

describe("photo names: each is a public address", () => {
  it("are plain words of lower-case letters and digits joined by single hyphens", () => {
    for (const name of ["placeholder-1", "class-2025-03", "trophy"]) expect(name, name).toMatch(PHOTO_NAME);
    for (const name of ["Class-1", "class 1", "class_1", "class--1", "-class", "class-", 'a"b', "a,b", "a/b", ""]) {
      expect(name, name).not.toMatch(PHOTO_NAME);
    }
  });

  it("hold for every photo listed and every photo encoded", () => {
    for (const name of [...GALLERY.photos.map((photo) => photo.file), ...Object.keys(GALLERY_ENCODED)]) expect(name).toMatch(PHOTO_NAME);
  });
});

describe("the encoder's own copy of the sizes and caps (scripts/encode-gallery.mjs)", () => {
  // A plain Node script cannot import the TypeScript module, so it keeps a copy: this keeps the two the same.
  const script = readFileSync(join(process.cwd(), "scripts", "encode-gallery.mjs"), "utf8");
  const KB = 1024;
  const variant = (name: GalleryVariant) => {
    const line = script.match(new RegExp(`^\\s*${name}: \\{ (height|longSide): (\\d+), caps: \\{ avif: (\\d+) \\* KB, webp: (\\d+) \\* KB \\} \\},$`, "m"));
    if (!line) throw new Error(`No line for the "${name}" size in the encoder`);
    return { side: line[1], pixels: Number(line[2]), caps: { avif: Number(line[3]) * KB, webp: Number(line[4]) * KB } };
  };

  it("encodes the thumbnails at the heights and caps the site reads", () => {
    for (const name of ["s", "l"] as const) {
      expect(variant(name), name).toEqual({ side: "height", pixels: VARIANT_HEIGHT[name], caps: BYTE_CAPS[name] });
    }
  });

  it("encodes the lightbox's size at 1,600px on the long side, within D30's caps", () => {
    expect(variant("xl")).toEqual({ side: "longSide", pixels: XL_LONG_SIDE, caps: BYTE_CAPS.xl });
  });

  it("refuses the same photo names the site does", () => {
    expect(script).toContain(`const PHOTO_NAME = ${PHOTO_NAME.toString()};`);
  });
});
