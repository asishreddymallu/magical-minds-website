import type { Vehicle } from "@/content/levels";
import { PANEL, pointAt, ROUTE, routeD, type RouteTable } from "@/lib/journey/path";
import { Cloud, SkyStar } from "../art/parts";
import { VEHICLE_ART } from "../art/vehicles";

/**
 * The desktop Journey's scene panel (docs/PLAN.md, Phase 5c; DESIGN.md §5, §7): from 1024px, the
 * right-hand column shows one map, held still while the levels scroll past, with the golden path
 * through a station per level. desktop-scene.ts pans the map under the vehicle, which stays in the
 * panel's middle, draws the path behind it (stroke-dashoffset), lights the stations it reaches and
 * shows the vehicle of the last one. Decoration: no text, hidden from assistive tech with the
 * backdrop it is drawn into. Map units are path.ts's: x right, y down.
 */

/** The route's id, which the drawn path and its dots reuse. */
const ROUTE_ID = "journey-route";

/** Clouds about the take-off and the climb into the dusk: their base's left end, and width. */
const CLOUDS = [
  { x: 560, y: -170, width: 60 },
  { x: 660, y: -100, width: 80 },
  { x: 640, y: -300, width: 70 },
  { x: 770, y: -215, width: 100 },
] as const;

/** Stars about the route through space: centre, size, and whether the softer gold. */
const STARS = [
  { x: 720, y: -420, size: 7, soft: true },
  { x: 900, y: -430, size: 9, soft: false },
  { x: 780, y: -560, size: 10, soft: false },
  { x: 720, y: -640, size: 9, soft: true },
  { x: 880, y: -690, size: 11, soft: false },
  { x: 1000, y: -700, size: 8, soft: true },
  { x: 1060, y: -560, size: 7, soft: false },
  { x: 1040, y: -440, size: 6, soft: true },
] as const;

/** The moon the capsule comes round, inside the route's last turn. */
const MOON = { x: 951, y: -515, r: 40 } as const;

const r = (value: number) => Math.round(value * 10) / 10;

interface JourneySceneProps {
  /** The route sampled once (path.ts routeTable): where the stations are. */
  table: RouteTable;
  /** Each level's vehicle, in order: one per station. */
  vehicles: readonly Vehicle[];
}

export function JourneyScene({ table, vehicles }: JourneySceneProps) {
  return (
    <div className="page-container journey-panel">
      <svg viewBox={`0 0 ${PANEL.width} ${PANEL.height}`} focusable="false" className="journey-panel-art">
        <g className="journey-map">
          {CLOUDS.map(({ x, y, width }) => (
            <Cloud key={x} x={x} y={y} width={width} className="journey-cloud" />
          ))}
          {STARS.map(({ x, y, size, soft }) => (
            <SkyStar key={x * y} x={x} y={y} size={size} className={soft ? "fill-gold-soft" : "fill-gold"} />
          ))}
          <circle cx={MOON.x} cy={MOON.y} r={MOON.r} className="fill-navy-100" />
          <path
            d={`M${MOON.x - 22} ${MOON.y - 10}a9 9 0 1 0 18 0a9 9 0 1 0-18 0M${MOON.x + 6} ${MOON.y + 14}a11 11 0 1 0 22 0a11 11 0 1 0-22 0M${MOON.x + 4} ${MOON.y - 22}a5 5 0 1 0 10 0a5 5 0 1 0-10 0`}
            className="fill-navy-200"
          />
          {/* The starting line, under the child's hands. */}
          <path d="M37-8V8" className="stroke-white" strokeWidth={4} strokeLinecap="round" />
          {/* The way ahead: a soft band for the day skies, gold dots for the night; the route drawn in gold over them. */}
          <g className="journey-route">
            <path id={ROUTE_ID} d={routeD(ROUTE)} pathLength={1} />
          </g>
          <use href={`#${ROUTE_ID}`} className="journey-route-dots" />
          <use href={`#${ROUTE_ID}`} className="journey-route-drawn" />
          {table.stations.map((distance) => {
            const { x, y } = pointAt(table, distance);
            return (
              <g key={distance} className="journey-station" transform={`translate(${r(x)} ${r(y)})`}>
                <circle r={11} className="journey-station-glow fill-gold-soft" />
                <circle r={6} className="fill-navy-800 stroke-gold" strokeWidth={2.5} />
                <circle r={2.5} className="journey-station-glow fill-gold" />
              </g>
            );
          })}
        </g>
        <g className="journey-vehicle" transform={`translate(${PANEL.anchor[0]} ${PANEL.anchor[1]})`}>
          {vehicles.map((vehicle, index) => {
            const { Art, pivot, facing, scale } = VEHICLE_ART[vehicle];
            const turn = facing ? `rotate(${-facing}) ` : "";
            return (
              <g key={index} className="journey-ride" data-facing={facing ?? undefined} opacity={0}>
                <g transform={`${turn}scale(${scale}) translate(${-pivot[0]} ${-pivot[1]})`}>
                  <Art />
                </g>
              </g>
            );
          })}
        </g>
      </svg>
    </div>
  );
}
