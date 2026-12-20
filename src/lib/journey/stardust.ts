/**
 * The Stars finale (docs/PLAN.md, Phase 5d): the abacus at 1,764 comes apart, bead by bead, into gold
 * stardust that swirls round the frame and settles into the Magical Minds logo. Everything here is a
 * pure function of the seed and of t, 0 at the first frame and 1 at the last, so the renderer
 * (src/app/dev/stars-frames) draws the same frames on every run.
 *
 * Positions are in frame units: the origin at the frame's centre, y up, the frame running from -0.5
 * to 0.5 each way, whatever its size in pixels. The abacus is the hero's own (layout.ts), scaled so
 * its frame is FINALE.abacusWidth of the frame.
 */
import { ABACUS_LAYOUT, abacusGeometry, beadCentreY, rodCentreX } from "@/lib/abacus/layout";
import { BEAD_REFS, BEADS_PER_ROD, numberToRods } from "@/lib/abacus/model";
import { seededRandom } from "@/lib/seeded-random";

export interface FramePoint {
  readonly x: number;
  readonly y: number;
}

/** A colour as 0–255 sRGB channels. */
export type Rgb = readonly [number, number, number];

/** A logo's pixels as ImageData or sharp's raw output has them: RGBA, row by row from the top. */
export interface LogoPixels {
  readonly width: number;
  readonly height: number;
  readonly data: ArrayLike<number>;
}

export const FINALE = {
  /** The Stars sum's radicand (√1,764 = 42), on the hero's phone abacus. */
  value: 1764,
  rodCount: 5,
  /** The abacus frame's width, as a share of the frame. */
  abacusWidth: 0.8,
  /** The logo's side as a share of the frame: 512px in a 1,080px frame, never above its own 512px (D12). */
  logoSize: 512 / 1080,
  specksPerBead: 120,
  /** A speck's glow, across, as a share of the frame (about 1.5–3.5px at 1,080). */
  speckSize: { min: 0.0014, max: 0.0032 },
  /** Specks keep this far inside the frame, so its edge cuts none of them. */
  edge: 0.04,
  /** The gold halo behind the finished logo, at its strongest. */
  halo: 0.35,
  seed: 1764,
} as const;

/** The brand colours the finale draws with (DESIGN.md §2; tests/unit/design-tokens.test.ts checks them). */
export const FINALE_COLOURS = {
  /** navy-950: the Stars level's night sky, behind every frame. */
  night: "#070b3d",
  gold: "#ffd23f",
  /** gold-soft: the halo. */
  glow: "#ffe48a",
  red: "#e5231b",
} as const;

/** When each part plays, as shares of the sequence (t). */
export const FINALE_TIMES = {
  /** Bead by bead, each taking `perBead` to come apart. */
  scatter: { start: 0.1, end: 0.36, perBead: 0.08 },
  /** The frame, rods and back panel fade once their beads have gone. */
  abacusFade: { start: 0.26, end: 0.42 },
  /** Each speck lands somewhere in here. */
  land: { start: 0.7, end: 0.84 },
  logoFade: { start: 0.8, end: 0.92 },
  /**
   * Ends between frames 67 and 68 of the 72 (frames.ts), so the last moving frame still shows some
   * dust: ending at 0.96 left frame 68 with 0.1% of it, a picture identical to the settled logo's.
   */
  dustFade: { start: 0.84, end: 0.955 },
} as const;

export interface FinaleBead {
  readonly centre: FramePoint;
  readonly red: boolean;
  /** When it starts to come apart. */
  readonly dissolve: number;
}

export interface Speck {
  /** The bead it leaves, in finaleBeads() order. */
  readonly bead: number;
  readonly from: FramePoint;
  readonly to: FramePoint;
  readonly launch: number;
  readonly arrive: number;
  /** How far it swirls round the centre on its way, anticlockwise, in radians: one turn and some. */
  readonly sweep: number;
  /** How far out it swings in the middle of its flight. */
  readonly swell: number;
  readonly size: number;
  readonly start: Rgb;
  readonly end: Rgb;
  /** Where its twinkle and wobble start, as a share of a cycle. */
  readonly phase: number;
}

export interface SpeckState {
  readonly x: number;
  readonly y: number;
  readonly size: number;
  readonly alpha: number;
  readonly colour: Rgb;
}

export interface FinaleFrame {
  /** Each bead's scale, from 1 (whole) to 0 (gone), in finaleBeads() order. */
  readonly beadScale: readonly number[];
  /** The opacity of the frame, the rods and the back panel. */
  readonly abacus: number;
  readonly logo: number;
  readonly halo: number;
  readonly specks: readonly SpeckState[];
}

const TAU = 2 * Math.PI;
/** Alpha at or above which a logo pixel counts as opaque. */
const OPAQUE = 128;
/** How far a speck swings out mid-flight, before the frame's edge caps it. */
const SWELL = { min: 0.02, max: 0.12 } as const;
/** A small in-and-out wobble in flight, and its cycles over the flight. */
const WOBBLE = { reach: 0.008, cycles: 2 } as const;
/** How much a speck dims at the trough of its twinkle, and how often it twinkles in flight. */
const TWINKLE = { depth: 0.35, cycles: 3 } as const;
/** A speck fades in over this share of its flight, as it leaves its bead. */
const APPEAR = 0.06;
/** From this share of its flight a speck turns from its bead's colour to the logo's where it lands. */
const COLOUR_TURN = 0.6;

const rgbOf = (hex: string): Rgb => [
  parseInt(hex.slice(1, 3), 16),
  parseInt(hex.slice(3, 5), 16),
  parseInt(hex.slice(5, 7), 16),
];
const GOLD = rgbOf(FINALE_COLOURS.gold);
const RED = rgbOf(FINALE_COLOURS.red);

/** How far t has come from `from` to `to`, held to [0, 1]. */
const progress = (from: number, to: number, t: number) => Math.min(1, Math.max(0, (t - from) / (to - from)));
const smoothstep = (from: number, to: number, t: number) => {
  const p = progress(from, to, t);
  return p * p * (3 - 2 * p);
};
/** Eases in and out, at rest at both ends. */
const smootherstep = (p: number) => p * p * p * (p * (6 * p - 15) + 10);
const mix = (from: Rgb, to: Rgb, amount: number): Rgb => [
  from[0] + (to[0] - from[0]) * amount,
  from[1] + (to[1] - from[1]) * amount,
  from[2] + (to[2] - from[2]) * amount,
];
const radiusOf = ({ x, y }: FramePoint) => Math.hypot(x, y);
const angleOf = ({ x, y }: FramePoint) => Math.atan2(y, x);
/** How far anticlockwise from one angle to another, in [0, 2π). */
const anticlockwise = (from: number, to: number) => (((to - from) % TAU) + TAU) % TAU;

/** The frame's side in the abacus's own world units (layout.ts): what the renderer's camera spans. */
export function worldPerFrame(): number {
  return abacusGeometry(FINALE.rodCount).width / FINALE.abacusWidth;
}

/** The abacus's beads at 1,764, rod by rod from the left, in the order every drawing numbers them. */
export function finaleBeads(): readonly FinaleBead[] {
  const world = worldPerFrame();
  const total = FINALE.rodCount * BEADS_PER_ROD;
  const redBead = (FINALE.rodCount - 1) * BEADS_PER_ROD;
  const { start, end, perBead } = FINALE_TIMES.scatter;
  return numberToRods(FINALE.value, FINALE.rodCount).flatMap((rod, rodIndex) =>
    BEAD_REFS.map((ref, n) => {
      const index = rodIndex * BEADS_PER_ROD + n;
      return {
        centre: { x: rodCentreX(rodIndex, FINALE.rodCount) / world, y: beadCentreY(rod, ref) / world },
        red: index === redBead,
        dissolve: start + (index / (total - 1)) * (end - perBead - start),
      };
    }),
  );
}

/** The logo's opaque pixels, as indexes row by row. Throws unless it is square RGBA with something opaque. */
function opaquePixels({ width, height, data }: LogoPixels): number[] {
  if (width <= 0 || width !== height || data.length !== width * height * 4) {
    throw new RangeError(`The logo must be square RGBA pixels, not ${width}×${height} with ${data.length} values.`);
  }
  const opaque = Array.from({ length: width * height }, (_, pixel) => pixel).filter((pixel) => data[pixel * 4 + 3] >= OPAQUE);
  if (opaque.length === 0) throw new RangeError("The logo has no opaque pixel for the dust to land on.");
  return opaque;
}

/** A random point on a bead's front face, an ellipse as wide and tall as the bead. */
function pointOnBead(centre: FramePoint, world: number, random: () => number): FramePoint {
  const reach = Math.sqrt(random());
  const angle = TAU * random();
  return {
    x: centre.x + (reach * Math.cos(angle) * ABACUS_LAYOUT.beadWidth) / 2 / world,
    y: centre.y + (reach * Math.sin(angle) * ABACUS_LAYOUT.beadHeight) / 2 / world,
  };
}

/** A random point inside one of the logo's pixels, the logo drawn FINALE.logoSize wide at the centre. */
function pointOnLogo(pixel: number, side: number, random: () => number): FramePoint {
  const column = pixel % side;
  const row = Math.floor(pixel / side);
  return {
    x: ((column + random()) / side - 0.5) * FINALE.logoSize,
    y: (0.5 - (row + random()) / side) * FINALE.logoSize,
  };
}

/** The swing out, capped so that, wobble and all, the speck stays FINALE.edge inside the frame. */
const swellFor = (from: FramePoint, to: FramePoint, share: number) =>
  Math.min(
    SWELL.min + share * (SWELL.max - SWELL.min),
    0.5 - FINALE.edge - WOBBLE.reach - Math.max(radiusOf(from), radiusOf(to)),
  );

/** Every speck of the finale: FINALE.specksPerBead from each bead, each to a point on the logo. */
export function stardust(logo: LogoPixels, seed: number = FINALE.seed): readonly Speck[] {
  const opaque = opaquePixels(logo);
  const random = seededRandom(seed);
  const world = worldPerFrame();
  const { scatter, land } = FINALE_TIMES;
  const { speckSize } = FINALE;
  return finaleBeads().flatMap((bead, beadIndex) =>
    Array.from({ length: FINALE.specksPerBead }, (): Speck => {
      const from = pointOnBead(bead.centre, world, random);
      const pixel = opaque[Math.floor(random() * opaque.length)];
      const to = pointOnLogo(pixel, logo.width, random);
      return {
        bead: beadIndex,
        from,
        to,
        launch: bead.dissolve + random() * scatter.perBead,
        arrive: land.start + random() * (land.end - land.start),
        sweep: anticlockwise(angleOf(from), angleOf(to)) + TAU,
        swell: swellFor(from, to, random()),
        size: speckSize.min + random() * (speckSize.max - speckSize.min),
        start: bead.red ? RED : GOLD,
        end: [logo.data[pixel * 4], logo.data[pixel * 4 + 1], logo.data[pixel * 4 + 2]],
        phase: random(),
      };
    }),
  );
}

/** One speck at t: on its bead until launch, swirling in, then on the logo; faded with the dust. */
function speckAt(speck: Speck, t: number, dust: number): SpeckState {
  const flight = progress(speck.launch, speck.arrive, t);
  const eased = smootherstep(flight);
  const lift = Math.sin(Math.PI * flight);
  const cycle = (cycles: number) => Math.sin(TAU * (cycles * flight + speck.phase));
  const from = radiusOf(speck.from);
  const radius = from + (radiusOf(speck.to) - from) * eased + lift * (speck.swell + WOBBLE.reach * cycle(WOBBLE.cycles));
  const angle = angleOf(speck.from) + speck.sweep * eased;
  const twinkle = 1 - TWINKLE.depth * lift * (0.5 + 0.5 * cycle(TWINKLE.cycles));
  return {
    x: radius * Math.cos(angle),
    y: radius * Math.sin(angle),
    size: speck.size,
    alpha: smoothstep(0, APPEAR, flight) * twinkle * dust,
    colour: mix(speck.start, speck.end, smoothstep(COLOUR_TURN, 1, flight)),
  };
}

/** How much of the dust still shows at t: all of it until it starts to fade, none once it has. */
export function dustLeft(t: number): number {
  return 1 - smoothstep(FINALE_TIMES.dustFade.start, FINALE_TIMES.dustFade.end, t);
}

/** Everything the frame at t shows (t from frameTime). */
export function finaleFrame(t: number, specks: readonly Speck[]): FinaleFrame {
  const { scatter, abacusFade, land, logoFade } = FINALE_TIMES;
  const dust = dustLeft(t);
  return {
    beadScale: finaleBeads().map(({ dissolve }) => 1 - progress(dissolve, dissolve + scatter.perBead, t) ** 2),
    abacus: 1 - smoothstep(abacusFade.start, abacusFade.end, t),
    logo: smoothstep(logoFade.start, logoFade.end, t),
    halo: FINALE.halo * smoothstep(land.start, logoFade.end, t),
    specks: specks.map((speck) => speckAt(speck, t, dust)),
  };
}

/** Frame `index` of `count`, as t: the first at 0, the last at 1, evenly between. */
export function frameTime(index: number, count: number): number {
  if (!Number.isInteger(count) || count < 2 || !Number.isInteger(index) || index < 0 || index >= count) {
    throw new RangeError(`A sequence of ${count} frames has frames 0 to ${count - 1}, not ${index}.`);
  }
  return index / (count - 1);
}
