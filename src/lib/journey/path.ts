/**
 * The golden path of the desktop Journey's scene panel (docs/PLAN.md, Phase 5c; DESIGN.md §5, §7):
 * one route through eight stations, one per level, along the ground, up into the dusk, through the
 * night beat into space and round the moon to the star. The vehicle stays still in the panel and
 * the map pans under it, so the vehicle is always in the panel's middle.
 * Pure: the motion chunk builds the table once, measures the page on a refresh, and while the
 * visitor scrolls only looks up a scroll's place on the path here: no layout is read.
 */

/** A point on the map, in map units: x right, y down. */
export type Point = readonly [x: number, y: number];

/** A station: where it is, and which way the path heads through it, in degrees (0 is right, negative is up). */
export interface Stop {
  readonly at: Point;
  readonly heading: number;
}

/**
 * The route, station by station. Each piece is as long as the scroll between its two levels'
 * centres, 160 map units per screen (two screens across the night beat, before Endeavours), so the
 * path draws at one speed all the way. Headings run from -84° to 8°: never across ±180°.
 */
export const ROUTE: readonly Stop[] = [
  { at: [0, 0], heading: 0 },
  { at: [159.7, -8.4], heading: -6 },
  { at: [318.1, -30.6], heading: -10 },
  { at: [474.3, -65.3], heading: -15 },
  { at: [621.7, -126.3], heading: -30 },
  { at: [818.6, -369.5], heading: -72 },
  { at: [851.8, -525.7], heading: -84 },
  { at: [964.7, -613.9], heading: 8 },
];

/** The panel: a `width` × `height` window onto the map, with the vehicle held at `anchor`. */
export const PANEL = { width: 300, height: 400, anchor: [120, 250] as Point } as const;

/**
 * A vehicle counts as at a station from this close (map units, about 11px of scroll on a 900px
 * screen), so a level scrolled to its centre to the nearest pixel shows its own vehicle.
 */
export const ARRIVAL = 2;

type Cubic = readonly [Point, Point, Point, Point];

const radians = (degrees: number) => (degrees * Math.PI) / 180;

/**
 * The route as cubic Bézier pieces from station to station, each leaving and arriving along the
 * stations' headings. A piece that turns is close to a circular arc (control points 4/3·tan(θ/4)
 * of the radius out); a straight one has its controls a third of the way along.
 */
export function routeCubics(stops: readonly Stop[]): Cubic[] {
  return stops.slice(1).map((end, index) => {
    const start = stops[index];
    const chord = Math.hypot(end.at[0] - start.at[0], end.at[1] - start.at[1]);
    const turn = radians(Math.abs(end.heading - start.heading));
    const reach = turn > 0 ? (chord / (2 * Math.sin(turn / 2))) * (4 / 3) * Math.tan(turn / 4) : chord / 3;
    const out = radians(start.heading);
    const into = radians(end.heading);
    return [
      start.at,
      [start.at[0] + reach * Math.cos(out), start.at[1] + reach * Math.sin(out)],
      [end.at[0] - reach * Math.cos(into), end.at[1] - reach * Math.sin(into)],
      end.at,
    ] as const;
  });
}

const round = (value: number) => Math.round(value * 10) / 10;

/** The route as an SVG path. */
export function routeD(stops: readonly Stop[]): string {
  const cubics = routeCubics(stops);
  const point = ([x, y]: Point) => `${round(x)} ${round(y)}`;
  return `M${point(stops[0].at)}${cubics.map(([, c1, c2, end]) => `C${point(c1)} ${point(c2)} ${point(end)}`).join("")}`;
}

/** The point on a piece at `t`, and the way it heads there (the derivative). */
function onCubic([p0, p1, p2, p3]: Cubic, t: number): [x: number, y: number, dx: number, dy: number] {
  const u = 1 - t;
  const [b0, b1, b2, b3] = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t];
  const [d0, d1, d2] = [3 * u * u, 6 * u * t, 3 * t * t];
  return [
    b0 * p0[0] + b1 * p1[0] + b2 * p2[0] + b3 * p3[0],
    b0 * p0[1] + b1 * p1[1] + b2 * p2[1] + b3 * p3[1],
    d0 * (p1[0] - p0[0]) + d1 * (p2[0] - p1[0]) + d2 * (p3[0] - p2[0]),
    d0 * (p1[1] - p0[1]) + d1 * (p2[1] - p1[1]) + d2 * (p3[1] - p2[1]),
  ];
}

/** The route sampled evenly along its length: what the chunk looks a distance up in. */
export interface RouteTable {
  /** The route's length, in map units. */
  readonly length: number;
  /** Each station's distance along the route. */
  readonly stations: readonly number[];
  /** The distance between samples. */
  readonly step: number;
  readonly x: Float64Array;
  readonly y: Float64Array;
  /** The heading at each sample, in degrees. */
  readonly angle: Float64Array;
}

/** How finely each piece is walked to measure its length. */
const WALK = 64;

/**
 * Builds the table once: walks each piece to measure it, then samples the route every `length /
 * (samples - 1)` units, so a look-up is an index and one interpolation.
 */
export function routeTable(stops: readonly Stop[], samples = 1024): RouteTable {
  const cubics = routeCubics(stops);
  /** Distance along the route at each walked point, and the point's place as piece + t. */
  const walked: number[] = [0];
  const place: number[] = [0];
  const stations = [0];
  let distance = 0;
  cubics.forEach((cubic, piece) => {
    let [lastX, lastY] = cubic[0];
    for (let index = 1; index <= WALK; index++) {
      const [x, y] = onCubic(cubic, index / WALK);
      distance += Math.hypot(x - lastX, y - lastY);
      [lastX, lastY] = [x, y];
      walked.push(distance);
      place.push(piece + index / WALK);
    }
    stations.push(distance);
  });

  const step = distance / (samples - 1);
  const table = { length: distance, stations, step, x: new Float64Array(samples), y: new Float64Array(samples), angle: new Float64Array(samples) };
  let next = 1;
  for (let sample = 0; sample < samples; sample++) {
    const target = Math.min(distance, sample * step);
    while (next < walked.length - 1 && walked[next] < target) next++;
    const share = (target - walked[next - 1]) / (walked[next] - walked[next - 1]);
    const at = place[next - 1] + share * (place[next] - place[next - 1]);
    const piece = Math.min(Math.floor(at), cubics.length - 1);
    const [x, y, dx, dy] = onCubic(cubics[piece], at - piece);
    table.x[sample] = x;
    table.y[sample] = y;
    table.angle[sample] = (Math.atan2(dy, dx) * 180) / Math.PI;
  }
  return table;
}

/** A place on the route, and its heading in degrees. */
export interface RoutePoint {
  readonly x: number;
  readonly y: number;
  readonly angle: number;
}

/** The point `distance` along the route, kept to the route's ends. */
export function pointAt(table: RouteTable, distance: number): RoutePoint {
  const along = Math.min(table.length, Math.max(0, distance)) / table.step;
  const index = Math.min(Math.floor(along), table.x.length - 2);
  const share = along - index;
  const mix = (values: Float64Array) => values[index] + share * (values[index + 1] - values[index]);
  return { x: mix(table.x), y: mix(table.y), angle: mix(table.angle) };
}

/** How far to move the map so `point` lands on the panel's anchor, where the vehicle is. */
export function panTo(point: RoutePoint): Point {
  return [PANEL.anchor[0] - point.x, PANEL.anchor[1] - point.y];
}

/** A scroll position the route is tied to: there, the vehicle is `distance` along it. */
export interface RouteStop {
  readonly scroll: number;
  readonly distance: number;
}

/**
 * The distance along the route at `scroll`: straight-line between the stops (each level centred on
 * the screen puts the vehicle on its station), still before the first and after the last.
 */
export function distanceAt(scroll: number, stops: readonly RouteStop[]): number {
  if (scroll <= stops[0].scroll) return stops[0].distance;
  for (let index = 1; index < stops.length; index++) {
    const stop = stops[index];
    if (scroll >= stop.scroll) continue;
    const last = stops[index - 1];
    return last.distance + ((scroll - last.scroll) / (stop.scroll - last.scroll)) * (stop.distance - last.distance);
  }
  return stops[stops.length - 1].distance;
}

/** The stop nearest `scroll`: the level whose centre is closest to the screen's, which the progress rail marks. */
export function nearestStop(scroll: number, stops: readonly RouteStop[]): number {
  let nearest = 0;
  for (let index = 1; index < stops.length; index++) {
    if (Math.abs(scroll - stops[index].scroll) < Math.abs(scroll - stops[nearest].scroll)) nearest = index;
  }
  return nearest;
}

/** How many stations the vehicle has reached `distance` along the route (the first from the start). */
export function stationsReached(distance: number, stations: readonly number[]): number {
  let reached = 0;
  while (reached < stations.length && distance >= stations[reached] - ARRIVAL) reached++;
  return Math.max(1, reached);
}

/**
 * Which vehicle rides at `distance`: the last station's, so each one changes on arriving at its
 * station. The first is the child on the starting line, who runs off it: leaving the first station,
 * the vehicle is already the second's.
 */
export function vehicleAt(distance: number, stations: readonly number[]): number {
  const reached = stationsReached(distance, stations);
  return reached === 1 && distance > stations[0] + ARRIVAL ? 1 : reached - 1;
}
