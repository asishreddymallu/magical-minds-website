/** Reads the outline paths that scripts/outline-lettering.mjs generates, for tests. */

export interface Point {
  x: number;
  y: number;
}

export interface Bounds {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

/**
 * Every point of an absolute path that uses only M, L, Q, C and Z: what the generator writes. Any
 * other command throws, so a generator change that writes relative or arc commands is caught.
 */
export function pathPoints(d: string): Point[] {
  const tokens = d.match(/[A-Za-z]|-?\d*\.?\d+/g) ?? [];
  const points: Point[] = [];
  let command = "";
  let index = 0;
  while (index < tokens.length) {
    const token = tokens[index];
    if (/[A-Za-z]/.test(token)) {
      if (!/^[MLQCZ]$/.test(token)) throw new Error(`Unexpected path command "${token}"`);
      command = token;
      index += 1;
      continue;
    }
    if (command === "Z") throw new Error("Numbers after Z");
    points.push({ x: Number(token), y: Number(tokens[index + 1]) });
    index += 2;
  }
  return points;
}

export function pointBounds(points: readonly Point[]): Bounds {
  return {
    minX: Math.min(...points.map((point) => point.x)),
    maxX: Math.max(...points.map((point) => point.x)),
    minY: Math.min(...points.map((point) => point.y)),
    maxY: Math.max(...points.map((point) => point.y)),
  };
}
