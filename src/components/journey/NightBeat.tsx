/**
 * The night beat (docs/PLAN.md, Phase 5c): a screen with no text between the last day level and the
 * first night one, where the desktop sky turns from dusk to night (lib/journey/sky.ts) while there
 * is nothing on the screen to read, so text never sits on a mid-tone. Decoration, hidden from
 * assistive tech. It takes its room only where the live scene can run (from 1024px, with motion and
 * JavaScript), and from the first paint, so nothing moves when the scene arms; until then, or if
 * the motion fails, it paints the dusk turning to night itself. The gold line runs through it.
 */
export function NightBeat() {
  return (
    <li className="journey-beat" aria-hidden="true">
      <div className="page-container journey-beat-line" />
    </li>
  );
}
