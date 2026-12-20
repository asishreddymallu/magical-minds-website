import { describe, expect, test } from "vitest";
import { ABACUS_LAYOUT, abacusGeometry, beadCentreY, rodCentreX } from "@/lib/abacus/layout";
import { BEAD_REFS, BEADS_PER_ROD, numberToRods } from "@/lib/abacus/model";
import {
  FINALE,
  FINALE_COLOURS,
  FINALE_TIMES,
  dustLeft,
  finaleBeads,
  finaleFrame,
  frameTime,
  stardust,
  worldPerFrame,
  type FinaleFrame,
  type LogoPixels,
  type Rgb,
  type Speck,
} from "./stardust";

interface Block {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  readonly rgb: Rgb;
}

/** A square logo of `size` pixels, transparent but for the blocks, each opaque in one colour. */
function logoOf(size: number, ...blocks: Block[]): LogoPixels {
  const data = new Uint8ClampedArray(size * size * 4);
  for (const { x, y, width, height, rgb } of blocks) {
    for (let row = y; row < y + height; row += 1) {
      for (let column = x; column < x + width; column += 1) data.set([...rgb, 255], (row * size + column) * 4);
    }
  }
  return { width: size, height: size, data };
}

const SIZE = 16;
const RED_BLOCK: Block = { x: 4, y: 8, width: 4, height: 4, rgb: [200, 30, 30] };
const LOGO = logoOf(SIZE, RED_BLOCK);
const SPECKS = stardust(LOGO);
const BEADS = finaleBeads();

/** Where a block of the logo lands in the frame: the logo is FINALE.logoSize wide, centred, y up. */
function blockInFrame({ x, y, width, height }: Block) {
  const side = FINALE.logoSize;
  return {
    left: (x / SIZE - 0.5) * side,
    right: ((x + width) / SIZE - 0.5) * side,
    top: (0.5 - y / SIZE) * side,
    bottom: (0.5 - (y + height) / SIZE) * side,
  };
}

const hexRgb = (hex: string): Rgb => [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16)) as unknown as Rgb;

/** t from 0 to 1 in `steps` equal steps. */
const times = (steps: number) => Array.from({ length: steps + 1 }, (_, step) => step / steps);

const frames = (steps: number): FinaleFrame[] => times(steps).map((t) => finaleFrame(t, SPECKS));

describe("the finale's abacus", () => {
  test("shows 1,764 on the hero's phone abacus, its frame FINALE.abacusWidth of the frame wide", () => {
    const world = worldPerFrame();
    const rods = numberToRods(FINALE.value, FINALE.rodCount);
    expect(abacusGeometry(FINALE.rodCount).width / world).toBeCloseTo(FINALE.abacusWidth, 12);
    expect(BEADS).toHaveLength(FINALE.rodCount * BEADS_PER_ROD);
    BEADS.forEach((bead, index) => {
      const rod = Math.floor(index / BEADS_PER_ROD);
      const ref = BEAD_REFS[index % BEADS_PER_ROD];
      expect(bead.centre.x).toBeCloseTo(rodCentreX(rod, FINALE.rodCount) / world, 12);
      expect(bead.centre.y).toBeCloseTo(beadCentreY(rods[rod], ref) / world, 12);
    });
  });

  test("paints one bead red, the units rod's upper bead, as the hero does", () => {
    const red = BEADS.flatMap((bead, index) => (bead.red ? [index] : []));
    expect(red).toEqual([(FINALE.rodCount - 1) * BEADS_PER_ROD]);
  });

  test("takes the beads apart one after another, rod by rod from the left, inside the scatter", () => {
    const { start, end, perBead } = FINALE_TIMES.scatter;
    const dissolves = BEADS.map((bead) => bead.dissolve);
    dissolves.slice(1).forEach((dissolve, index) => expect(dissolve).toBeGreaterThan(dissolves[index]));
    expect(dissolves[0]).toBe(start);
    expect(dissolves[dissolves.length - 1] + perBead).toBeCloseTo(end, 12);
  });
});

describe("stardust", () => {
  test("gives every bead FINALE.specksPerBead specks, each leaving from a point on the bead's face", () => {
    const world = worldPerFrame();
    expect(SPECKS).toHaveLength(BEADS.length * FINALE.specksPerBead);
    BEADS.forEach((bead, index) => {
      const own = SPECKS.filter((speck) => speck.bead === index);
      expect(own).toHaveLength(FINALE.specksPerBead);
      for (const { from } of own) {
        const across = ((from.x - bead.centre.x) * world) / (ABACUS_LAYOUT.beadWidth / 2);
        const down = ((from.y - bead.centre.y) * world) / (ABACUS_LAYOUT.beadHeight / 2);
        expect(across ** 2 + down ** 2).toBeLessThanOrEqual(1);
      }
    });
  });

  test("aims every speck at an opaque pixel of the logo, drawn FINALE.logoSize wide in the frame's centre", () => {
    const { left, right, top, bottom } = blockInFrame(RED_BLOCK);
    for (const { to, end } of SPECKS) {
      expect(to.x).toBeGreaterThanOrEqual(left);
      expect(to.x).toBeLessThanOrEqual(right);
      expect(to.y).toBeGreaterThanOrEqual(bottom);
      expect(to.y).toBeLessThanOrEqual(top);
      expect(end).toEqual(RED_BLOCK.rgb);
    }
  });

  test("lands each speck in the colour of the logo where it lands", () => {
    const navy: Block = { x: 0, y: 0, width: SIZE / 2, height: SIZE, rgb: [10, 15, 106] };
    const yellow: Block = { x: SIZE / 2, y: 0, width: SIZE / 2, height: SIZE, rgb: [255, 240, 0] };
    const specks = stardust(logoOf(SIZE, navy, yellow));
    for (const { to, end } of specks) expect(end).toEqual(to.x < 0 ? navy.rgb : yellow.rgb);
    expect(new Set(specks.map(({ end }) => end.join()))).toEqual(new Set([navy.rgb.join(), yellow.rgb.join()]));
  });

  test("starts the specks gold, and the red bead's red", () => {
    for (const speck of SPECKS) {
      expect(speck.start).toEqual(hexRgb(BEADS[speck.bead].red ? FINALE_COLOURS.red : FINALE_COLOURS.gold));
    }
  });

  test("launches each speck while its bead comes apart, and lands it inside the landing", () => {
    for (const speck of SPECKS) {
      const { dissolve } = BEADS[speck.bead];
      expect(speck.launch).toBeGreaterThanOrEqual(dissolve);
      expect(speck.launch).toBeLessThanOrEqual(dissolve + FINALE_TIMES.scatter.perBead);
      expect(speck.arrive).toBeGreaterThanOrEqual(FINALE_TIMES.land.start);
      expect(speck.arrive).toBeLessThanOrEqual(FINALE_TIMES.land.end);
    }
  });

  test("swirls each speck anticlockwise at least once round the centre on its way", () => {
    for (const { sweep } of SPECKS) {
      expect(sweep).toBeGreaterThanOrEqual(2 * Math.PI);
      expect(sweep).toBeLessThan(4 * Math.PI);
    }
  });

  test("comes out the same for the same seed, and otherwise for another", () => {
    expect(stardust(LOGO)).toEqual(SPECKS);
    expect(stardust(LOGO, FINALE.seed)).toEqual(SPECKS);
    expect(stardust(LOGO, FINALE.seed + 1)).not.toEqual(SPECKS);
  });

  test.each([
    ["not square", { width: 4, height: 2, data: new Uint8ClampedArray(32) }],
    ["empty", { width: 0, height: 0, data: new Uint8ClampedArray(0) }],
    ["short of its pixels", { width: 2, height: 2, data: new Uint8ClampedArray(12) }],
    ["with nothing opaque to land on", logoOf(2)],
  ])("refuses a logo %s", (_, logo) => {
    expect(() => stardust(logo)).toThrow(RangeError);
  });
});

describe("finaleFrame", () => {
  test("opens on the whole abacus, before any dust or logo", () => {
    const first = finaleFrame(0, SPECKS);
    expect(first.beadScale).toEqual(BEADS.map(() => 1));
    expect([first.abacus, first.logo, first.halo]).toEqual([1, 0, 0]);
    first.specks.forEach((speck, index) => {
      expect(speck.alpha).toBe(0);
      expect(speck.x).toBeCloseTo(SPECKS[index].from.x, 12);
      expect(speck.y).toBeCloseTo(SPECKS[index].from.y, 12);
    });
  });

  test("holds the abacus still until the scatter starts", () => {
    const first = finaleFrame(0, SPECKS);
    expect(finaleFrame(FINALE_TIMES.scatter.start / 2, SPECKS)).toEqual(first);
    expect(finaleFrame(FINALE_TIMES.scatter.start, SPECKS)).toEqual(first);
  });

  test("ends on the logo alone, in its halo: the beads gone, the abacus faded, the dust landed and faded", () => {
    const last = finaleFrame(1, SPECKS);
    expect(last.beadScale).toEqual(BEADS.map(() => 0));
    expect([last.abacus, last.logo, last.halo]).toEqual([0, 1, FINALE.halo]);
    last.specks.forEach((speck, index) => {
      expect(speck.alpha).toBe(0);
      expect(speck.x).toBeCloseTo(SPECKS[index].to.x, 12);
      expect(speck.y).toBeCloseTo(SPECKS[index].to.y, 12);
      expect(speck.colour).toEqual(SPECKS[index].end);
    });
  });

  test("holds the last frame once the logo is in and the dust has faded", () => {
    const settled = Math.max(FINALE_TIMES.logoFade.end, FINALE_TIMES.dustFade.end);
    expect(finaleFrame(settled, SPECKS)).toEqual(finaleFrame(1, SPECKS));
  });

  test("shows all the dust until it starts to fade and none once it has, less and less between", () => {
    const { start, end } = FINALE_TIMES.dustFade;
    expect([dustLeft(0), dustLeft(start), dustLeft(end), dustLeft(1)]).toEqual([1, 1, 0, 0]);
    const fading = Array.from({ length: 11 }, (_, step) => dustLeft(start + ((end - start) * step) / 10));
    fading.slice(1).forEach((left, step) => expect(left).toBeLessThan(fading[step]));
  });

  test("only ever takes the abacus away and brings the logo in", () => {
    const all = frames(120);
    all.slice(1).forEach((frame, index) => {
      const before = all[index];
      expect(frame.abacus).toBeLessThanOrEqual(before.abacus);
      expect(frame.logo).toBeGreaterThanOrEqual(before.logo);
      expect(frame.halo).toBeGreaterThanOrEqual(before.halo);
      frame.beadScale.forEach((scale, bead) => expect(scale).toBeLessThanOrEqual(before.beadScale[bead]));
    });
  });

  test("lights the halo only once the abacus has gone, as the renderer draws it opaque over the bare sky", () => {
    for (const frame of frames(240)) expect(frame.halo > 0 && frame.abacus > 0).toBe(false);
  });

  test("keeps every speck inside the frame, clear of its edges, all the way", () => {
    const limit = 0.5 - FINALE.edge;
    for (const frame of frames(90)) {
      for (const { x, y } of frame.specks) {
        expect(Math.abs(x)).toBeLessThanOrEqual(limit);
        expect(Math.abs(y)).toBeLessThanOrEqual(limit);
      }
    }
  });

  test("moves a speck only between its launch and its landing, showing it only once it has left its bead", () => {
    const at = FINALE.specksPerBead * 7 + 3;
    const speck: Speck = SPECKS[at];
    const before = finaleFrame(speck.launch, SPECKS).specks[at];
    expect([before.x, before.y, before.alpha]).toEqual([
      expect.closeTo(speck.from.x, 12),
      expect.closeTo(speck.from.y, 12),
      0,
    ]);
    const landed = finaleFrame(speck.arrive, SPECKS).specks[at];
    expect([landed.x, landed.y]).toEqual([expect.closeTo(speck.to.x, 12), expect.closeTo(speck.to.y, 12)]);
    const flying = finaleFrame((speck.launch + speck.arrive) / 2, SPECKS).specks[at];
    expect(flying.alpha).toBeGreaterThan(0);
  });

  test("swirls the dust round the centre: halfway, every quarter of the frame has its share", () => {
    const { specks } = finaleFrame((FINALE_TIMES.scatter.end + FINALE_TIMES.land.start) / 2, SPECKS);
    const quarters = [0, 0, 0, 0];
    for (const { x, y } of specks) quarters[(x >= 0 ? 0 : 1) + (y >= 0 ? 0 : 2)] += 1;
    for (const count of quarters) expect(count / specks.length).toBeGreaterThan(0.15);
  });
});

describe("frameTime", () => {
  test("spreads the frames evenly, the first at 0 and the last at 1", () => {
    expect(frameTime(0, 72)).toBe(0);
    expect(frameTime(71, 72)).toBe(1);
    expect(frameTime(1, 3)).toBe(0.5);
  });

  test.each([
    [0, 1],
    [0, 2.5],
    [-1, 10],
    [10, 10],
    [0.5, 10],
  ])("refuses frame %d of %d", (index, count) => {
    expect(() => frameTime(index, count)).toThrow(RangeError);
  });
});
