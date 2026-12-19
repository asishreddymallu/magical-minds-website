import { beadTransform } from "@/lib/abacus/bead-variables";
import { beadSvgPath } from "@/lib/abacus/bead-shape";
import { FRAME_CORNER_RADIUS, UNIT_MARK, abacusView, hasUnitMark } from "@/lib/abacus/framing";
import { ABACUS_LAYOUT, abacusGeometry, backPanel, beadCentreY, rodCentreX } from "@/lib/abacus/layout";
import { LOWER_BEAD_INDEXES, type BeadRef, type RodState } from "@/lib/abacus/model";

interface AbacusSvgProps {
  rodCount: number;
  /** Prefix for the ids inside the drawing (gradient, bead shape): unique on the page. */
  id: string;
  /** The rod whose upper bead is the red one (DESIGN.md §5). The units rod by default. */
  activeRod?: number;
  /** The units rod, where the unit marks count from: the rightmost unless decimals sit to its right (D5). */
  unitRod?: number;
  className?: string;
}

const BEADS_ON_A_ROD: readonly BeadRef[] = [
  { kind: "upper" },
  ...LOWER_BEAD_INDEXES.map((index) => ({ kind: "lower" as const, index })),
];
const AT_REST: RodState = { upper: false, lower: 0 };

/** Rounds to 3 decimals: plenty for the drawing, and keeps the inline HTML small. */
const r = (value: number) => Math.round(value * 1000) / 1000;

/** The same bicone silhouette the 3D scene lathes its beads from (bead-shape.ts). */
const BEAD_PATH = beadSvgPath();

/** The frame as one shape: a rounded outer rectangle with the inner window cut out (even-odd). */
function framePath(rodCount: number): string {
  const g = abacusGeometry(rodCount);
  const left = -g.width / 2;
  const top = -g.height / 2;
  const k = FRAME_CORNER_RADIUS;
  const outer = `M${r(left + k)} ${r(top)}h${r(g.width - 2 * k)}a${k} ${k} 0 0 1 ${k} ${k}v${r(g.height - 2 * k)}a${k} ${k} 0 0 1 ${-k} ${k}h${r(-(g.width - 2 * k))}a${k} ${k} 0 0 1 ${-k} ${-k}v${r(-(g.height - 2 * k))}a${k} ${k} 0 0 1 ${k} ${-k}Z`;
  const inner = `M${r(g.innerLeft)} ${r(-g.innerTop)}H${r(g.innerRight)}V${r(-g.innerBottom)}H${r(g.innerLeft)}Z`;
  return outer + inner;
}

/**
 * The abacus drawn flat from the same model and layout as the 3D scene (docs/PLAN.md, D1): the
 * hero's placeholder until the canvas is ready, and its stand-in if WebGL fails. A few KB of HTML
 * and no requests. Every bead is drawn at rest and slides by the custom properties of
 * bead-variables.ts, set on any element around it, so a client parent shows any number without
 * drawing it again; with none set, it shows 0. Decorative: the readout beside it says the value.
 * A server component; y points down here, so world y is negated.
 */
export function AbacusSvg({ rodCount, id, activeRod = rodCount - 1, unitRod = rodCount - 1, className }: AbacusSvgProps) {
  const g = abacusGeometry(rodCount);
  const view = abacusView(rodCount);
  const panel = backPanel(rodCount);
  const rodIndexes = Array.from({ length: rodCount }, (_, index) => index);
  const gold = `${id}-gold`;
  const bead = `${id}-bead`;
  const beamY = -g.beamTop;
  const rodTop = -g.innerTop;
  const rodHeight = g.innerTop - g.innerBottom;

  return (
    <svg
      viewBox={`${r(view.minX)} ${r(view.minY)} ${r(view.width)} ${r(view.height)}`}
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

      {/* Opaque, like the 3D scene's: nothing behind the abacus shows through its window. */}
      <rect
        x={r(panel.left)}
        y={r(-panel.top)}
        width={r(panel.right - panel.left)}
        height={r(panel.top - panel.bottom)}
        className="fill-ivory-deep"
      />

      {rodIndexes.map((index) => (
        <rect
          key={index}
          x={r(rodCentreX(index, rodCount) - ABACUS_LAYOUT.rodRadius)}
          y={r(rodTop)}
          width={r(ABACUS_LAYOUT.rodRadius * 2)}
          height={r(rodHeight)}
          className="fill-gold"
        />
      ))}

      <path d={framePath(rodCount)} fillRule="evenodd" className="fill-navy-800" />
      <rect
        x={r(g.innerLeft)}
        y={r(beamY)}
        width={r(g.innerRight - g.innerLeft)}
        height={ABACUS_LAYOUT.beamHeight}
        className="fill-navy-800"
      />
      {rodIndexes.map((index) =>
        hasUnitMark(index, rodCount, unitRod) ? (
          <circle
            key={index}
            cx={r(rodCentreX(index, rodCount))}
            cy={r(beamY + ABACUS_LAYOUT.beamHeight / 2)}
            r={UNIT_MARK.radius}
            className="fill-gold-soft"
          />
        ) : null,
      )}

      {/* Every bead inherits the gold, said once (the home page draws eight abaci); the red one's class wins over it. */}
      <g fill={`url(#${gold})`}>
        {rodIndexes.map((rodIndex) =>
          BEADS_ON_A_ROD.map((ref, beadIndex) => (
            <use
              key={`${rodIndex}-${beadIndex}`}
              data-bead
              href={`#${bead}`}
              x={r(rodCentreX(rodIndex, rodCount))}
              y={r(-beadCentreY(AT_REST, ref))}
              style={{ transform: beadTransform(rodCount - 1 - rodIndex, ref) }}
              className={ref.kind === "upper" && rodIndex === activeRod ? "fill-red" : undefined}
            />
          )),
        )}
      </g>
    </svg>
  );
}
