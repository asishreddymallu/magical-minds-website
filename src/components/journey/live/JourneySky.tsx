import { SKIES } from "@/lib/journey/sky";

/**
 * The desktop Journey's sky (docs/PLAN.md, Phase 5c): a full-screen layer per sky, morning to deep
 * night, each a gentle gradient of its own (globals.css, "The live desktop scene"), and the stars.
 * desktop-scene.ts crossfades them by opacity as the visitor scrolls.
 */
export function JourneySky() {
  return (
    <div className="journey-sky">
      {SKIES.map((sky) => (
        <div key={sky} data-sky={sky} />
      ))}
      <div className="journey-sky-stars" />
    </div>
  );
}
