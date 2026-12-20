import { describe, expect, it } from "vitest";
import { BYTE_CAPS, GALLERY_DIR, galleryPath, VARIANT_HEIGHT } from "./files";

describe("gallery files", () => {
  it("names each file after the photo, its size and its format", () => {
    expect(galleryPath("placeholder-1", "s", "avif")).toBe(`${GALLERY_DIR}/placeholder-1-s.avif`);
    expect(galleryPath("class-3", "l", "webp")).toBe(`${GALLERY_DIR}/class-3-l.webp`);
  });

  it("makes the large size taller than the small, with bigger caps", () => {
    expect(VARIANT_HEIGHT.l).toBeGreaterThan(VARIANT_HEIGHT.s);
    expect(BYTE_CAPS.l.avif).toBeGreaterThan(BYTE_CAPS.s.avif);
    expect(BYTE_CAPS.l.webp).toBeGreaterThan(BYTE_CAPS.s.webp);
  });

  it("lets a WebP weigh at most 1.4 times its AVIF, the rule the stars frames follow", () => {
    for (const variant of ["s", "l"] as const) {
      expect(BYTE_CAPS[variant].webp / BYTE_CAPS[variant].avif).toBeLessThanOrEqual(1.4);
    }
  });
});
