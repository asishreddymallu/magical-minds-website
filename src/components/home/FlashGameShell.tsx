import { Star } from "@/components/ui/Star";
import { WHY_ABACUS } from "@/content/home";
import { sumOf } from "@/lib/flash/rounds";

/**
 * The flash card in "Why abacus" (docs/PLAN.md Phase 6): a sample round, with its total behind a
 * <details>. That is the whole card without JavaScript, and until the HomeLive chunk arrives. The
 * chunk builds the Flash Anzan game in `.flash-stage`, next to the sample, and swaps it in with
 * `data-ready`. They share the stage's one grid cell, which home-sections.css keeps as tall as the
 * game from the first paint, so the swap moves nothing.
 *
 * `data-home-live` (load-trigger.ts HOME_LIVE_ATTRIBUTE) tells JourneyLoader to load the chunk once
 * the card is near, and tells the chunk where the game goes. Server-rendered: no client code here.
 */
export function FlashGameShell() {
  const { sample } = WHY_ABACUS;

  return (
    <div className="flash-panel" data-home-live="flash">
      <Star className="absolute top-5 right-5 size-6" />
      <h3 className="text-h3">{sample.title}</h3>
      <div className="flash-stage mt-2">
        <div className="flash-sample">
          <p>{sample.instruction}</p>
          {/* role="list": Safari and VoiceOver drop the list role (and so its name) when the bullets are removed. */}
          <ol role="list" className="sample-numbers" aria-label="Numbers to add">
            {sample.numbers.map((number, index) => (
              <li key={index} className="sample-number numerals">
                {number}
              </li>
            ))}
          </ol>
          <details className="sample-reveal">
            <summary>{sample.reveal}</summary>
            {/* The total is worked out here, so it is always the real one (DESIGN.md §11: every number is real maths). */}
            <p className="mt-3">
              {sample.numbers.join(" + ")} = <strong className="sample-total numerals">{sumOf(sample.numbers)}</strong>
            </p>
          </details>
        </div>
      </div>
    </div>
  );
}
