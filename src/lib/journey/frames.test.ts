import { describe, expect, test } from "vitest";
import {
  FRAME_BUDGET,
  FRAME_SETS,
  PICTURE_COUNT,
  POSTER_FORMATS,
  POSTER_SIZES,
  STARS_FRAMES,
  pictureOf,
  pictureSource,
  posterSource,
  posterSrcSet,
} from "./frames";
import { FINALE_TIMES, dustLeft, frameTime } from "./stardust";

const { count, firstMoving, lastMoving } = STARS_FRAMES;
const LAST_PICTURE = PICTURE_COUNT - 1;
/** Four steps of an 8-bit channel: dust any fainter rounds away and the frame is the settled logo's. */
const VISIBLE_DUST = 4 / 255;

describe("STARS_FRAMES", () => {
  test("has a frame count within the plan's 60 to 90", () => {
    expect(count).toBeGreaterThanOrEqual(60);
    expect(count).toBeLessThanOrEqual(90);
  });

  test("holds the abacus still for exactly the frames before the scatter starts", () => {
    expect(frameTime(firstMoving - 1, count)).toBeLessThanOrEqual(FINALE_TIMES.scatter.start);
    expect(frameTime(firstMoving, count)).toBeGreaterThan(FINALE_TIMES.scatter.start);
  });

  test("holds the logo still for exactly the frames after the logo and the dust have settled", () => {
    const settled = Math.max(FINALE_TIMES.logoFade.end, FINALE_TIMES.dustFade.end);
    expect(frameTime(lastMoving, count)).toBeLessThan(settled);
    expect(frameTime(lastMoving + 1, count)).toBeGreaterThanOrEqual(settled);
  });

  test("keeps the last moving frame apart from the settled logo: enough dust is left to see", () => {
    expect(dustLeft(frameTime(lastMoving, count))).toBeGreaterThanOrEqual(VISIBLE_DUST);
  });

  test("draws phone frames at half the wide frames' size", () => {
    expect(FRAME_SETS.phone.size * 2).toBe(FRAME_SETS.wide.size);
  });
});

describe("pictureOf", () => {
  test("gives every held frame at the start the first picture", () => {
    for (let frame = 0; frame < firstMoving; frame += 1) expect(pictureOf(frame)).toBe(0);
  });

  test("gives each moving frame a picture of its own, in order", () => {
    const pictures = Array.from({ length: lastMoving - firstMoving + 1 }, (_, index) => pictureOf(firstMoving + index));
    expect(pictures).toEqual(Array.from({ length: pictures.length }, (_, index) => index + 1));
  });

  test("gives every held frame at the end the last picture", () => {
    for (let frame = lastMoving + 1; frame < count; frame += 1) expect(pictureOf(frame)).toBe(LAST_PICTURE);
  });

  test("counts the first picture, one per moving frame and the last", () => {
    expect(PICTURE_COUNT).toBe(lastMoving - firstMoving + 3);
    expect(pictureOf(count - 1)).toBe(LAST_PICTURE);
  });

  test.each([-1, count, 1.5, Number.NaN])("refuses frame %s", (frame) => {
    expect(() => pictureOf(frame)).toThrow(RangeError);
  });
});

describe("pictureSource", () => {
  test("serves each set's pictures from its own folder, numbered from 00", () => {
    expect(pictureSource("phone", 0)).toBe("/images/journey/stars/540/00.avif");
    expect(pictureSource("wide", 7)).toBe("/images/journey/stars/1080/07.avif");
    expect(pictureSource("wide", LAST_PICTURE - 1)).toBe(`/images/journey/stars/1080/${LAST_PICTURE - 1}.avif`);
  });

  test("ends every set on the wide poster, so the finished logo is never scaled up (D12)", () => {
    for (const set of ["phone", "wide"] as const) {
      expect(pictureSource(set, LAST_PICTURE)).toBe(posterSource(FRAME_SETS.wide.size, "avif"));
    }
  });

  test.each([-1, PICTURE_COUNT, 0.5])("refuses picture %s", (picture) => {
    expect(() => pictureSource("wide", picture)).toThrow(RangeError);
  });
});

describe("the poster", () => {
  test("comes at both frame sizes in AVIF and WebP", () => {
    expect([...POSTER_SIZES]).toEqual([FRAME_SETS.phone.size, FRAME_SETS.wide.size]);
    expect([...POSTER_FORMATS]).toEqual(["avif", "webp"]);
    expect(posterSource(540, "webp")).toBe("/images/journey/stars/poster-540.webp");
  });

  test("lists both sizes by width for <picture>", () => {
    expect(posterSrcSet("avif")).toBe("/images/journey/stars/poster-540.avif 540w, /images/journey/stars/poster-1080.avif 1080w");
  });
});

describe("FRAME_BUDGET", () => {
  test("holds the plan's budgets, in KB of 1,024 bytes", () => {
    expect(FRAME_BUDGET.frame).toEqual({ phone: 12 * 1024, wide: 36 * 1024 });
    expect(FRAME_BUDGET.set).toEqual({ phone: 600 * 1024, wide: 1.8 * 1024 * 1024 });
    expect(FRAME_BUDGET.poster).toBe(40 * 1024);
  });
});
