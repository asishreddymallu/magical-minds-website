import { describe, expect, it } from "vitest";
import {
  ARRIVAL,
  distanceAt,
  nearestStop,
  PANEL,
  panTo,
  pointAt,
  ROUTE,
  routeCubics,
  routeD,
  routeTable,
  stationsReached,
  vehicleAt,
  type RouteStop,
} from "./path";

const TABLE = routeTable(ROUTE);
/** Map units of path per screen of scroll (path.ts ROUTE). */
const PER_SCREEN = 160;
/** Screens of scroll between one level's centre and the next: two across the night beat, before Endeavours. */
const SCREENS_BETWEEN = [1, 1, 1, 1, 2, 1, 1];

describe("the route", () => {
  it("runs piece by piece from station to station, leaving and arriving along each station's heading", () => {
    const cubics = routeCubics(ROUTE);
    expect(cubics).toHaveLength(ROUTE.length - 1);
    cubics.forEach(([start, out, into, end], index) => {
      expect(start).toEqual(ROUTE[index].at);
      expect(end).toEqual(ROUTE[index + 1].at);
      const heading = (from: readonly number[], to: readonly number[]) => (Math.atan2(to[1] - from[1], to[0] - from[0]) * 180) / Math.PI;
      expect(heading(start, out)).toBeCloseTo(ROUTE[index].heading, 6);
      expect(heading(into, end)).toBeCloseTo(ROUTE[index + 1].heading, 6);
    });
  });

  it("runs straight where a piece does not turn, its controls a third of the way along", () => {
    const [[start, out, into, end]] = routeCubics([
      { at: [0, 0], heading: 0 },
      { at: [90, 0], heading: 0 },
    ]);
    expect(start).toEqual([0, 0]);
    expect(out[0]).toBeCloseTo(30, 9);
    expect(out[1]).toBeCloseTo(0, 9);
    expect(into[0]).toBeCloseTo(60, 9);
    expect(into[1]).toBeCloseTo(0, 9);
    expect(end).toEqual([90, 0]);
  });

  it("draws as one SVG path: a move, then a curve per piece", () => {
    const d = routeD(ROUTE);
    expect(d.startsWith("M0 0C")).toBe(true);
    expect(d.match(/C/g)).toHaveLength(ROUTE.length - 1);
    expect(d).not.toMatch(/\d\.\d\d/);
  });

  it("is as long between two stations as the scroll between their levels, so it draws at one speed", () => {
    const pieces = TABLE.stations.slice(1).map((station, index) => station - TABLE.stations[index]);
    pieces.forEach((piece, index) => expect(piece / (PER_SCREEN * SCREENS_BETWEEN[index])).toBeCloseTo(1, 2));
    expect(TABLE.length).toBeCloseTo(PER_SCREEN * SCREENS_BETWEEN.reduce((sum, screens) => sum + screens), 0);
  });

  it("climbs from the ground to the stars: never heading down until it comes round the moon", () => {
    const lastPiece = TABLE.stations.at(-2)!;
    for (let distance = 0; distance < lastPiece; distance += 4) expect(pointAt(TABLE, distance).angle).toBeLessThanOrEqual(0);
    expect(ROUTE.at(-1)!.at[1]).toBeLessThan(ROUTE[0].at[1] - 500);
  });
});

describe("routeTable and pointAt", () => {
  it.each(ROUTE.map((stop, index) => [index + 1, stop] as const))("puts station %i where it is on the map, heading its way", (number, stop) => {
    const point = pointAt(TABLE, TABLE.stations[number - 1]);
    expect(point.x).toBeCloseTo(stop.at[0], 1);
    expect(point.y).toBeCloseTo(stop.at[1], 1);
    expect(Math.abs(point.angle - stop.heading)).toBeLessThan(0.5);
  });

  it("samples the route evenly along its length", () => {
    for (let index = 1; index < TABLE.x.length; index++) {
      const gap = Math.hypot(TABLE.x[index] - TABLE.x[index - 1], TABLE.y[index] - TABLE.y[index - 1]);
      expect(gap / TABLE.step).toBeCloseTo(1, 2);
    }
  });

  it("turns smoothly: no jump in heading between samples", () => {
    for (let index = 1; index < TABLE.angle.length; index++) expect(Math.abs(TABLE.angle[index] - TABLE.angle[index - 1])).toBeLessThan(1.5);
  });

  it("keeps to the route's ends", () => {
    expect(pointAt(TABLE, -50)).toEqual(pointAt(TABLE, 0));
    expect(pointAt(TABLE, TABLE.length + 50)).toEqual(pointAt(TABLE, TABLE.length));
    expect(pointAt(TABLE, TABLE.length).x).toBeCloseTo(ROUTE.at(-1)!.at[0], 6);
  });
});

describe("panTo", () => {
  it("holds the vehicle on the panel's anchor, wherever it is on the route", () => {
    for (let distance = 0; distance <= TABLE.length; distance += 7) {
      const point = pointAt(TABLE, distance);
      const [x, y] = panTo(point);
      expect(point.x + x).toBeCloseTo(PANEL.anchor[0], 9);
      expect(point.y + y).toBeCloseTo(PANEL.anchor[1], 9);
    }
  });

  it("keeps the anchor in the panel's middle band, with more room ahead (right and up) than behind", () => {
    const [x, y] = PANEL.anchor;
    expect(x / PANEL.width).toBeGreaterThanOrEqual(0.25);
    expect(x / PANEL.width).toBeLessThanOrEqual(0.5);
    expect(y / PANEL.height).toBeGreaterThanOrEqual(0.5);
    expect(y / PANEL.height).toBeLessThanOrEqual(0.75);
  });
});

describe("distanceAt", () => {
  /** Each level centred at a screen of 900px, the night beat a screen of its own. */
  const STOPS: RouteStop[] = TABLE.stations.map((distance, index) => ({ scroll: 1000 + 900 * (index + (index >= 5 ? 1 : 0)), distance }));

  it("puts the vehicle on station i when level i is centred", () => {
    for (const stop of STOPS) expect(distanceAt(stop.scroll, STOPS)).toBe(stop.distance);
  });

  it("draws the path in step with the scroll: one straight line from the first station to the last", () => {
    const first = STOPS[0];
    const last = STOPS.at(-1)!;
    for (let scroll = first.scroll; scroll <= last.scroll; scroll += 37) {
      const straight = first.distance + ((scroll - first.scroll) / (last.scroll - first.scroll)) * (last.distance - first.distance);
      expect(distanceAt(scroll, STOPS)).toBeCloseTo(straight, 0);
    }
  });

  it("holds still before the first stop and after the last", () => {
    expect(distanceAt(0, STOPS)).toBe(0);
    expect(distanceAt(1e6, STOPS)).toBe(TABLE.length);
  });

  it("passes over two stops at the same scroll", () => {
    const stops = [
      { scroll: 0, distance: 0 },
      { scroll: 100, distance: 10 },
      { scroll: 100, distance: 20 },
      { scroll: 200, distance: 30 },
    ];
    expect(distanceAt(50, stops)).toBe(5);
    expect(distanceAt(100, stops)).toBe(20);
    expect(distanceAt(150, stops)).toBe(25);
  });
});

describe("nearestStop", () => {
  const STOPS: RouteStop[] = [0, 900, 1800, 3600].map((scroll, index) => ({ scroll, distance: index * 100 }));

  it("marks the level whose centre is nearest the screen's, switching half way between two", () => {
    expect(nearestStop(-500, STOPS)).toBe(0);
    expect(nearestStop(449, STOPS)).toBe(0);
    expect(nearestStop(451, STOPS)).toBe(1);
    expect(nearestStop(2699, STOPS)).toBe(2);
    expect(nearestStop(2701, STOPS)).toBe(3);
    expect(nearestStop(1e6, STOPS)).toBe(3);
  });
});

describe("vehicleAt and stationsReached", () => {
  const { stations } = TABLE;

  it.each(stations.map((distance, index) => [index + 1, distance] as const))("station %i: its own vehicle, and every station up to it lit", (number, distance) => {
    expect(vehicleAt(distance, stations)).toBe(number - 1);
    expect(stationsReached(distance, stations)).toBe(number);
  });

  it("changes on arriving at a station, give or take the arrival margin", () => {
    expect(vehicleAt(stations[3] - ARRIVAL - 0.01, stations)).toBe(2);
    expect(vehicleAt(stations[3] - ARRIVAL, stations)).toBe(3);
  });

  it("has the child run off the starting line: the second vehicle as soon as it leaves the first station", () => {
    expect(vehicleAt(-10, stations)).toBe(0);
    expect(vehicleAt(ARRIVAL, stations)).toBe(0);
    expect(vehicleAt(ARRIVAL + 0.01, stations)).toBe(1);
    expect(stationsReached(ARRIVAL + 0.01, stations)).toBe(1);
    expect(stationsReached(-10, stations)).toBe(1);
  });

  it("keeps the last vehicle past the end", () => {
    expect(vehicleAt(TABLE.length + 100, stations)).toBe(stations.length - 1);
  });
});
