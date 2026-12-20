/**
 * The ids and class of the Journey's sprite (JourneySprite.tsx), in a module of their own: the server
 * drawings use them, and so does the motion chunk (live/), which must not bring the drawing code with it.
 */

/** The star: scenes, badges and the badge burst place it with `<use href="#journey-star">`. */
export const STAR_SYMBOL_ID = "journey-star";

/** The Journey abaci's shared parts (LevelAbacus): the bead shape and the body behind the beads. */
export const JOURNEY_BEAD_ID = "journey-bead";
export const JOURNEY_ABACUS_BODY_ID = "journey-abacus-body";

/** The group that holds an abacus's beads, rod by rod, the upper bead first: the sprite's stylesheet places them. */
export const JOURNEY_BEADS_CLASS = "journey-beads";

/** The beads' gold gradient, defined once in the sprite: JourneyEnd's drifting beads fill with it too. */
export const JOURNEY_ABACUS_GOLD_ID = "journey-abacus-gold";
