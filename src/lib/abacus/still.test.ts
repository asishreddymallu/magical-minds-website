import { describe, expect, it } from "vitest";
import { abacusView } from "./framing";
import { STILLS, stillPath, stillSize, stillSrcSet } from "./still";

describe("stillSize", () => {
  it.each(Object.keys(STILLS) as Array<keyof typeof STILLS>)("frames the %s abacus exactly like the SVG's view box", (kind) => {
    const { width, height } = stillSize(kind);
    const view = abacusView(STILLS[kind].rodCount);

    expect(width).toBe(STILLS[kind].width);
    expect(Math.abs(width / height - view.width / view.height)).toBeLessThan(0.01);
  });
});

describe("still file names", () => {
  it("names each crop, density and format", () => {
    expect(stillPath("wide", 2, "avif")).toBe("/images/hero/abacus-wide@2x.avif");
  });

  it("lists both densities for a srcset", () => {
    expect(stillSrcSet("phone", "webp")).toBe(
      "/images/hero/abacus-phone@1x.webp 1x, /images/hero/abacus-phone@2x.webp 2x",
    );
  });
});
