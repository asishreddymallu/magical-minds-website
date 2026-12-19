import { ABACUS_LAYOUT, abacusGeometry, beadCentreY, rodCentreX } from "@/lib/abacus/layout";
import { LOWER_BEAD_INDEXES, type AbacusState, type BeadRef } from "@/lib/abacus/model";

interface AbacusSvgProps {
  rods: AbacusState;
  /** Prefix for the ids inside the drawing (gradient, bead shape): unique on the page. */
  id: string;
  /** The rod whose upper bead is the red one (DESIGN.md §5). The units rod by default. */
  activeRod?: number;
  className?: string;
}

const BEADS_ON_A_ROD: readonly BeadRef[] = [
  { kind: "upper" },
  ...LOWER_BEAD_INDEXES.map((index) => ({ kind: "lower" as const, index })),
];

/** Room around the frame, in world units, so its rounded corners are not clipped. */
const PADDING = 0.06;
const FRAME_RADIUS = 0.2;
/** A bead is drawn a little shorter than its slot, so neighbours show a hairline gap. */
const BEAD_GAP = 0.03;
/** Soroban unit marks: a dot on the beam every third rod, counting from the units rod. */
const UNIT_MARK_EVERY = 3;
const UNIT_MARK_RADIUS = 0.05;

/** Rounds to 3 decimals: plenty for the drawing, and keeps the inline HTML small. */
const r = (value: number) => Math.round(value * 1000) / 1000;

/** A bicone seen from the front: a flattened hexagon with softened corners, centred on the origin. */
function beadPath(): string {
  const w = ABACUS_LAYOUT.beadWidth / 2;
  const h = (ABACUS_LAYOUT.beadHeight - BEAD_GAP) / 2;
  const flat = w * 0.32;
  const shoulder = w * 0.62;
  return [
    `M${r(-w)} 0`,
    `Q${r(-w * 0.96)} ${r(-h * 0.3)} ${r(-shoulder)} ${r(-h * 0.72)}`,
    `L${r(-flat * 1.3)} ${r(-h * 0.98)}`,
    `Q${r(-flat)} ${r(-h)} ${r(-flat * 0.6)} ${r(-h)}`,
    `H${r(flat * 0.6)}`,
    `Q${r(flat)} ${r(-h)} ${r(flat * 1.3)} ${r(-h * 0.98)}`,
    `L${r(shoulder)} ${r(-h * 0.72)}`,
    `Q${r(w * 0.96)} ${r(-h * 0.3)} ${r(w)} 0`,
    `Q${r(w * 0.96)} ${r(h * 0.3)} ${r(shoulder)} ${r(h * 0.72)}`,
    `L${r(flat * 1.3)} ${r(h * 0.98)}`,
    `Q${r(flat)} ${r(h)} ${r(flat * 0.6)} ${r(h)}`,
    `H${r(-flat * 0.6)}`,
    `Q${r(-flat)} ${r(h)} ${r(-flat * 1.3)} ${r(h * 0.98)}`,
    `L${r(-shoulder)} ${r(h * 0.72)}`,
    `Q${r(-w * 0.96)} ${r(h * 0.3)} ${r(-w)} 0Z`,
  ].join("");
}

const BEAD_PATH = beadPath();

/** The frame as one shape: a rounded outer rectangle with the inner window cut out (even-odd). */
function framePath(rodCount: number): string {
  const g = abacusGeometry(rodCount);
  const left = -g.width / 2;
  const top = -g.height / 2;
  const k = FRAME_RADIUS;
  const outer = `M${r(left + k)} ${r(top)}h${r(g.width - 2 * k)}a${k} ${k} 0 0 1 ${k} ${k}v${r(g.height - 2 * k)}a${k} ${k} 0 0 1 ${-k} ${k}h${r(-(g.width - 2 * k))}a${k} ${k} 0 0 1 ${-k} ${-k}v${r(-(g.height - 2 * k))}a${k} ${k} 0 0 1 ${k} ${-k}Z`;
  const inner = `M${r(g.innerLeft)} ${r(-g.innerTop)}H${r(g.innerRight)}V${r(-g.innerBottom)}H${r(g.innerLeft)}Z`;
  return outer + inner;
}

/**
 * The abacus at rest, drawn flat from the same model and layout as the 3D scene (docs/PLAN.md, D1):
 * the hero's placeholder until the canvas is ready, a few KB of HTML and no requests. Decorative:
 * the readout beside it says the value. A server component; y points down here, so world y is negated.
 */
export function AbacusSvg({ rods, id, activeRod = rods.length - 1, className }: AbacusSvgProps) {
  const g = abacusGeometry(rods.length);
  const viewWidth = g.width + 2 * PADDING;
  const viewHeight = g.height + 2 * PADDING;
  const gold = `${id}-gold`;
  const bead = `${id}-bead`;
  const beamY = -g.beamTop;
  const rodTop = -g.innerTop;
  const rodHeight = g.innerTop - g.innerBottom;

  return (
    <svg
      viewBox={`${r(-viewWidth / 2)} ${r(-viewHeight / 2)} ${r(viewWidth)} ${r(viewHeight)}`}
      aria-hidden="true"
      focusable="false"
      className={className}
    >
      <defs>
        <linearGradient id={gold} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" style={{ stopColor: "var(--color-gold-soft)" }} />
          <stop offset="0.5" style={{ stopColor: "var(--color-gold)" }} />
        </linearGradient>
        <path id={bead} d={BEAD_PATH} />
      </defs>

      {rods.map((_, index) => (
        <rect
          key={index}
          x={r(rodCentreX(index, rods.length) - ABACUS_LAYOUT.rodRadius)}
          y={r(rodTop)}
          width={r(ABACUS_LAYOUT.rodRadius * 2)}
          height={r(rodHeight)}
          className="fill-gold"
        />
      ))}

      <path d={framePath(rods.length)} fillRule="evenodd" className="fill-navy-800" />
      <rect
        x={r(g.innerLeft)}
        y={r(beamY)}
        width={r(g.innerRight - g.innerLeft)}
        height={ABACUS_LAYOUT.beamHeight}
        className="fill-navy-800"
      />
      {rods.map((_, index) =>
        (rods.length - 1 - index) % UNIT_MARK_EVERY === 0 ? (
          <circle
            key={index}
            cx={r(rodCentreX(index, rods.length))}
            cy={r(beamY + ABACUS_LAYOUT.beamHeight / 2)}
            r={UNIT_MARK_RADIUS}
            className="fill-gold-soft"
          />
        ) : null,
      )}

      {rods.map((rod, rodIndex) =>
        BEADS_ON_A_ROD.map((ref, beadIndex) => {
          const red = ref.kind === "upper" && rodIndex === activeRod;
          return (
            <use
              key={`${rodIndex}-${beadIndex}`}
              data-bead
              href={`#${bead}`}
              x={r(rodCentreX(rodIndex, rods.length))}
              y={r(-beadCentreY(rod, ref))}
              fill={red ? undefined : `url(#${gold})`}
              className={red ? "fill-red" : undefined}
            />
          );
        }),
      )}
    </svg>
  );
}
