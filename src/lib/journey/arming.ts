/**
 * Which parts of the Journey get a start state when the motion chunk arrives (docs/PLAN.md 5b).
 *
 * The server renders every level in its final state. The chunk may only rewind what is still below
 * the viewport: rewinding something the visitor can see would make it jump, and rewinding something
 * above would replay it on the way back up. So only "below" is armed; the rest stays final.
 */

export type Placement = "above" | "in-view" | "below";

/** A box's top and bottom edges, relative to the viewport's top (as getBoundingClientRect gives). */
export interface VerticalBox {
  readonly top: number;
  readonly bottom: number;
}

export function placement(box: VerticalBox, viewportHeight: number): Placement {
  if (box.bottom <= 0) return "above";
  if (box.top >= viewportHeight) return "below";
  return "in-view";
}

export function startsArmed(box: VerticalBox, viewportHeight: number): boolean {
  return placement(box, viewportHeight) === "below";
}
