import { cx } from "@/lib/cx";
import { beadsForPercent } from "@/lib/loader/progress";

/*
 * A small flat soroban for the loader: three rods, each with 1 upper and 4 lower beads, showing the
 * same number as the digits beside it (the shared rules in lib/abacus/model.ts). Beads move with
 * `transform` only. Coordinates are in the SVG's own units.
 *
 * Layout, top to bottom: upper deck 6-37, beam 37-43, lower deck 43-119. Each bead is 14 tall and
 * the beads sit 15 apart. At rest the upper bead touches the top and the lower beads the bottom;
 * "active" pushes them against the beam. Both decks have the same 17 of travel.
 */
const VIEW_WIDTH = 132;
const VIEW_HEIGHT = 126;
const ROD_X = [24, 66, 108] as const;
const ROD_TOP = 6;
const ROD_BOTTOM = 119;
const BEAM = { y: 37, height: 6 } as const;
const BEAD_PITCH = 15;
const TRAVEL = 17;
const UPPER_REST_Y = 13;
const LOWER_REST_Y = 67;
const LOWER_BEADS = 4;
/** A rounded double-cone seen from the side, centred on its own origin. */
const BEAD_PATH = "M-10 0 0-5.5 10 0 0 5.5Z";
const BEAD_GLOSS_PATH = "M-6.5-.6-2-3.4";
/** The one red bead: the upper bead of the ones rod, the rod that moves the most (DESIGN.md §5). */
const RED_BEAD = { rod: ROD_X.length - 1, bead: "upper" } as const;

interface BeadProps {
  kind: "upper" | "lower";
  restY: number;
  /** Which way the bead travels when it is pushed against the beam. */
  direction: 1 | -1;
  active: boolean;
  red?: boolean;
}

function Bead({ kind, restY, direction, active, red = false }: BeadProps) {
  return (
    <g
      data-loader-bead={kind}
      data-active={active}
      className="loader-bead"
      style={active ? { transform: `translateY(${direction * TRAVEL}px)` } : undefined}
    >
      <g transform={`translate(0 ${restY})`}>
        <path
          d={BEAD_PATH}
          strokeWidth="3"
          strokeLinejoin="round"
          className={red ? "fill-red stroke-red" : "fill-gold stroke-gold"}
        />
        <path d={BEAD_GLOSS_PATH} strokeWidth="1.4" strokeLinecap="round" className="stroke-white/45" />
      </g>
    </g>
  );
}

interface LoaderAbacusProps {
  /** 0 to 100. Whole numbers show on the rods. */
  percent: number;
  className?: string;
}

/** Decorative: the loader announces "Loading" separately, so this stays out of the accessibility tree. */
export function LoaderAbacus({ percent, className }: LoaderAbacusProps) {
  const rods = beadsForPercent(percent);

  return (
    <svg
      viewBox={`0 0 ${VIEW_WIDTH} ${VIEW_HEIGHT}`}
      aria-hidden="true"
      focusable="false"
      className={cx("shrink-0", className)}
    >
      <rect x="2" y="2" width="128" height="122" rx="12" strokeWidth="3" className="fill-navy-800 stroke-navy-700" />
      <rect x="2" y={BEAM.y} width="128" height={BEAM.height} className="fill-navy-700" />
      {rods.map((rod, rodIndex) => (
        <g key={ROD_X[rodIndex]} data-loader-rod={rodIndex} transform={`translate(${ROD_X[rodIndex]} 0)`}>
          <line x1="0" y1={ROD_TOP} x2="0" y2={ROD_BOTTOM} strokeWidth="2" className="stroke-gold-soft/60" />
          <Bead
            kind="upper"
            restY={UPPER_REST_Y}
            direction={1}
            active={rod.upper}
            red={rodIndex === RED_BEAD.rod && RED_BEAD.bead === "upper"}
          />
          {Array.from({ length: LOWER_BEADS }, (_, beadIndex) => (
            <Bead
              key={beadIndex}
              kind="lower"
              restY={LOWER_REST_Y + beadIndex * BEAD_PITCH}
              direction={-1}
              /* The beads nearest the beam are the first to rise. */
              active={beadIndex < rod.lower}
            />
          ))}
        </g>
      ))}
    </svg>
  );
}
