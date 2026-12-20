import { existsSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { GALLERY } from "@/content/gallery";
import { GALLERY_ENCODED } from "@/content/gallery-encoded";
import { BYTE_CAPS, galleryPath, VARIANT_HEIGHT, type GalleryFormat, type GalleryVariant } from "@/lib/gallery/files";

const PUBLIC = join(process.cwd(), "public");
const VARIANTS: GalleryVariant[] = ["s", "l"];
const FORMATS: GalleryFormat[] = ["avif", "webp"];

describe("gallery files (docs/PLAN.md, Phase 6, D18)", () => {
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

  it("lists in the content only photos that were encoded", () => {
    for (const photo of GALLERY.photos) expect(Object.keys(GALLERY_ENCODED)).toContain(photo.file);
  });
});
