/**
 * The Stars player's arithmetic (docs/PLAN.md, Phase 5d): the frame a scroll position shows, the
 * order the pictures load in, the nearest picture ready to draw and the pictures worth decoding.
 * Pure and small: the player's chunk has it.
 */

function assertCount(count: number): void {
  if (!Number.isInteger(count) || count < 1) throw new RangeError(`A sequence has a whole number of pictures, not ${count}.`);
}

/** The frame of `count` shown at `progress`: 0 at the start of the scroll, 1 at the end. */
export function frameAt(progress: number, count: number): number {
  assertCount(count);
  const held = Number.isNaN(progress) ? 0 : Math.min(1, Math.max(0, progress));
  return Math.round(held * (count - 1));
}

/** Every picture once: the first and the last, then the middle of each gap, a level of gaps at a time. */
export function loadOrder(count: number): number[] {
  assertCount(count);
  const order = count === 1 ? [0] : [0, count - 1];
  const gaps: [number, number][] = [[0, count - 1]];
  for (let index = 0; index < gaps.length; index += 1) {
    const [from, to] = gaps[index];
    if (to - from < 2) continue;
    const middle = Math.floor((from + to) / 2);
    order.push(middle);
    gaps.push([from, middle], [middle, to]);
  }
  return order;
}

/** The loaded picture nearest `target`, the earlier on a tie; -1 while none has loaded. */
export function nearestLoaded(target: number, count: number, isLoaded: (index: number) => boolean): number {
  for (let distance = 0; distance < count; distance += 1) {
    if (target - distance >= 0 && isLoaded(target - distance)) return target - distance;
    if (target + distance < count && isLoaded(target + distance)) return target + distance;
  }
  return -1;
}

/** The pictures within `radius` of `target`, nearest first and the earlier first on a tie: those worth decoding. */
export function around(target: number, count: number, radius: number): number[] {
  const near = [target];
  for (let distance = 1; distance <= radius; distance += 1) {
    if (target - distance >= 0) near.push(target - distance);
    if (target + distance < count) near.push(target + distance);
  }
  return near;
}
