/**
 * A section's own stylesheet, written into the page beside the section that needs it. A route stylesheet
 * of the inner pages' own would be preloaded by every page that links to them, home included, and
 * left unused there; a utility class of theirs would grow the shared sheet home loads (docs/PLAN.md,
 * 7a as built). So the layout that Tailwind's utilities cannot say plainly is a string in the
 * section's source, in the `components` layer (the shared sheet declares the layer order, so a utility
 * still wins), and only a page that draws the section carries it. Plain, flat CSS: it reaches the browser as written.
 */
export function PageStyle({ css }: { css: string }) {
  return <style>{css}</style>;
}
