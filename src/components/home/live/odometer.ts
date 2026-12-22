/**
 * The odometer (docs/PLAN.md Phase 6, 6c; DESIGN.md §6): a stat still below the screen when the
 * chunk's styles arrive counts up as it comes into view, each column (and the separator on its right)
 * blank until the count reaches it. A stat on screen or above it stays as the server drew it, and so
 * does every stat under reduced motion or forced colours: the numbers are always in the HTML. The
 * stat's own text never leaves it: while it rolls, the text is unpainted but still what screen
 * readers read (nothing under a reader's cursor changes), and the strips, hidden from them, roll over
 * it. Transform only, and nothing moves (odometer.css).
 */
import { REDUCED_MOTION_QUERY } from "@/components/motion/use-page-signals";
import { ROLL_TOTAL_MS, odometerPieces, stripKeyframes } from "@/lib/home/odometer";
import { EASE } from "@/lib/motion/tokens";
import { h, whenStyled } from "./dom";

/** Set by odometer.css on the section: the chunk's styles are in (see whenStyled). */
export const STYLED_PROPERTY = "--odometer";

const VALUE_SELECTOR = ".stats-value";
/** On a stat while it rolls: its own text unpainted, under the strips (odometer.css). */
const ROLLING_CLASS = "odometer-rolling";
const EASING = `cubic-bezier(${EASE.outExpo.join(", ")})`;
/** The numbers stay still: with reduced motion, and in forced colours, which would paint the stat's text under the strips. */
const STILL_QUERY = `${REDUCED_MOTION_QUERY}, (forced-colors: active)`;

type Undo = () => void;

const still = () => window.matchMedia(STILL_QUERY).matches;

/** The window round a rolling cell: a digit's, or a separator's, which comes in with the digit on its left. */
const CELL_CLASS = { digit: "odometer-digit", separator: "odometer-separator" } as const;

/**
 * Counts one stat up over its own text. The undo ends the roll at once; the roll calls it itself when
 * it lands. A stat that cannot count up (odometerPieces) stays as it is.
 */
function roll(value: HTMLElement): Undo {
  const pieces = odometerPieces(value.textContent ?? "");
  if (!pieces) return () => {};
  const cells: { strip: HTMLElement; positions: readonly number[] }[] = [];
  const visual = h(
    "span",
    { class: "odometer", "aria-hidden": "true" },
    ...pieces.map((piece) => {
      if ("text" in piece) return piece.text;
      const strip = h("span", { class: "odometer-strip" }, piece.lines.join("\n"));
      cells.push({ strip, positions: piece.positions });
      const own = piece.lines[piece.lines.length - 1];
      return h("span", { class: CELL_CLASS[piece.kind] }, h("span", { class: "odometer-hold" }, own), strip);
    }),
  );
  // Started before the stat changes, so a browser that cannot animate them leaves it as it was. All on
  // one clock, so the cells that change at a step slide together (stripKeyframes).
  const animations = cells.map(({ strip, positions }) =>
    strip.animate(stripKeyframes(positions), {
      duration: ROLL_TOTAL_MS,
      easing: EASING,
      fill: "both",
    }),
  );
  value.classList.add(ROLLING_CLASS);
  value.append(visual);

  let done = false;
  const undo = () => {
    if (done) return;
    done = true;
    for (const animation of animations) animation.cancel();
    visual.remove();
    value.classList.remove(ROLLING_CLASS);
  };
  // A cancelled roll rejects `finished`: it has been undone already.
  Promise.all(animations.map((animation) => animation.finished)).then(undo, () => {});
  return undo;
}

/** Sets up the Stats section. The undo stops every roll, leaving each stat as the server drew it. */
export function setupOdometer(section: HTMLElement, report: (error: unknown) => void): Undo {
  if (still()) return () => {};
  const undos: Undo[] = [];

  const observer = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      observer.unobserve(entry.target);
      if (still()) continue;
      try {
        undos.push(roll(entry.target as HTMLElement));
      } catch (error) {
        report(error);
      }
    }
  });
  const stop = () => {
    observer.disconnect();
    for (const undo of undos) undo();
  };

  const cancelStyled = whenStyled(
    section,
    STYLED_PROPERTY,
    () => {
      // Only stats wholly below the screen by now: one on it, or scrolled past, shows its number.
      for (const value of section.querySelectorAll<HTMLElement>(VALUE_SELECTOR)) {
        if (value.getBoundingClientRect().top >= window.innerHeight) observer.observe(value);
      }
    },
    (error) => {
      stop();
      report(error);
    },
  );

  return () => {
    cancelStyled();
    stop();
  };
}
