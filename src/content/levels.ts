/**
 * The eight levels of the Magical Minds journey, in order (DESIGN.md §7).
 * ⚠️ PLACEHOLDER: replace the scenes with the academy's real syllabus when it arrives.
 */

export interface Level {
  name: string;
  /** What the level looks like on the Journey: one short line. */
  scene: string;
}

export const LEVELS = [
  { name: "Starters", scene: "On the starting line" },
  { name: "Movers", scene: "Running down the path" },
  { name: "Riders", scene: "Off on a bicycle" },
  { name: "Racers", scene: "Zooming in a race car" },
  { name: "Flyers", scene: "Flying above the clouds" },
  { name: "Endeavours", scene: "Launching a rocket" },
  { name: "Achievers", scene: "In orbit, the moon in view" },
  { name: "Stars", scene: "Shining among the stars" },
] as const satisfies readonly Level[];
