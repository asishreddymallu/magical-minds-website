import { describe, expect, it } from "vitest";
import { BYTE_CAPS, GALLERY_DIR, galleryPath, VARIANT_HEIGHT, XL_LONG_SIDE, xlSize } from "./files";

describe("gallery files", () => {
  it("names each file after the photo, its size and its format", () => {
    expect(galleryPath("placeholder-1", "s", "avif")).toBe(`${GALLERY_DIR}/placeholder-1-s.avif`);
    expect(galleryPath("class-3", "l", "webp")).toBe(`${GALLERY_DIR}/class-3-l.webp`);
    expect(galleryPath("class-3", "xl", "webp")).toBe(`${GALLERY_DIR}/class-3-xl.webp`);
  });

  it("makes each size larger than the one before, with bigger caps", () => {
    expect(VARIANT_HEIGHT.l).toBeGreaterThan(VARIANT_HEIGHT.s);
    expect(XL_LONG_SIDE).toBeGreaterThan(VARIANT_HEIGHT.l);
    for (const format of ["avif", "webp"] as const) {
      expect(BYTE_CAPS.l[format]).toBeGreaterThan(BYTE_CAPS.s[format]);
      expect(BYTE_CAPS.xl[format]).toBeGreaterThan(BYTE_CAPS.l[format]);
    }
  });

  it("lets a thumbnail's WebP weigh at most 1.4 times its AVIF, the rule the stars frames follow", () => {
    for (const variant of ["s", "l"] as const) {
      expect(BYTE_CAPS[variant].webp / BYTE_CAPS[variant].avif).toBeLessThanOrEqual(1.4);
    }
  });

  it("gives the lightbox's size D30's caps: 1,600px on the long side, AVIF 160 KB, WebP 240 KB", () => {
    expect(XL_LONG_SIDE).toBe(1600);
    expect(BYTE_CAPS.xl).toEqual({ avif: 160 * 1024, webp: 240 * 1024 });
  });

  describe("xlSize", () => {
    it("puts the long side at 1,600px, whichever side it is", () => {
      expect(xlSize({ width: 312, height: 416 })).toEqual({ width: 1200, height: 1600 });
      expect(xlSize({ width: 624, height: 416 })).toEqual({ width: 1600, height: 1066 });
      expect(xlSize({ width: 416, height: 416 })).toEqual({ width: 1600, height: 1600 });
    });

    it("rounds the short side to an even number of pixels, as the encoder does", () => {
      // 1600 × 416 / 554 = 1201.4 and 1600 × 332 / 416 = 1276.9: each to the nearest even number.
      expect(xlSize({ width: 554, height: 416 })).toEqual({ width: 1600, height: 1202 });
      expect(xlSize({ width: 332, height: 416 })).toEqual({ width: 1276, height: 1600 });
    });
  });
});
