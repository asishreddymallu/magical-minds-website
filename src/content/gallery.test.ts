import { describe, expect, it } from "vitest";
import { GALLERY } from "./gallery";
import { GALLERY_ENCODED } from "./gallery-encoded";

describe("gallery content", () => {
  it("is not published until the academy supplies real photos", () => {
    expect(GALLERY.published).toBe(false);
  });

  it("gives every photo its own file, alt text and written consent", () => {
    const files = GALLERY.photos.map((photo) => photo.file);
    expect(new Set(files).size).toBe(files.length);
    for (const photo of GALLERY.photos) {
      expect(photo.alt.length, photo.file).toBeGreaterThan(10);
      expect(photo.consent, photo.file).toBe("written");
    }
  });

  it("has encoded files for every photo (npm run encode:gallery), at a size the strip can reserve", () => {
    for (const photo of GALLERY.photos) {
      const encoded = GALLERY_ENCODED[photo.file];
      expect(encoded, photo.file).toBeDefined();
      expect(encoded?.height, photo.file).toBe(416);
      expect(encoded?.width ?? 0, photo.file).toBeGreaterThan(200);
      expect(encoded?.color, photo.file).toMatch(/^#[0-9a-f]{6}$/);
    }
  });

  it("never publishes a placeholder", () => {
    if (!GALLERY.published) return;
    expect(GALLERY.photos.filter((photo) => photo.placeholder)).toEqual([]);
  });

  it("marks every photo as a placeholder, and says so in its alt text, while the section is unpublished", () => {
    if (GALLERY.published) return;
    for (const photo of GALLERY.photos) {
      expect(photo.placeholder, photo.file).toBe(true);
      expect(photo.alt, photo.file).toMatch(/^PLACEHOLDER/);
    }
  });
});
