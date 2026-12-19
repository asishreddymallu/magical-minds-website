import { expect, type Locator, type Page } from "@playwright/test";
import { fitScale, PHONE_RODS, WIDE_RODS } from "../../src/lib/abacus/framing";
import { beadCentreY, rodCentreX } from "../../src/lib/abacus/layout";
import { LOWER_BEAD_INDEXES, rodsToNumber, type BeadRef, type RodState } from "../../src/lib/abacus/model";

/**
 * Helpers for the hero's abacus specs. The live 3D abacus draws in software in these browsers
 * (SwiftShader), so setting it up takes seconds, and longer while other workers draw too.
 */

export const STAGE = ".abacus-stage";
const SETTLE_TIMEOUT_MS = 60_000;

/** The 3D abacus has faded in over its placeholder, played its intro, and every bead has stopped. */
export async function waitForAbacusSettled(page: Page): Promise<void> {
  await expect(page.locator(STAGE)).toHaveAttribute("data-settled", "", { timeout: SETTLE_TIMEOUT_MS });
}

/** "The abacus shows 627": the figure's name, from its caption, says what the abacus shows. */
export async function expectAbacusShows(page: Page, value: string): Promise<void> {
  await expect(page.getByRole("figure", { name: `The abacus shows ${value}` })).toBeVisible();
}

/** The rods the hero shows at this viewport (framing.ts): 5 on phones, 9 from 768px. */
export function rodCountFor(page: Page): number {
  const viewport = page.viewportSize();
  if (!viewport) throw new Error("The page has no viewport size");
  return viewport.width < 768 ? PHONE_RODS : WIDE_RODS;
}

/**
 * Where a bead's centre is in the viewport, for a rod in the state `rod`. Every drawing of the abacus
 * fits its view in the stage, centred (framing.ts fitScale), with world y pointing up.
 */
export async function beadPoint(page: Page, rodIndex: number, rod: RodState, bead: BeadRef): Promise<{ x: number; y: number }> {
  const box = await page.locator(STAGE).boundingBox();
  if (!box) throw new Error("The abacus stage is not laid out");
  const rodCount = rodCountFor(page);
  const scale = fitScale(box.width, box.height, rodCount);
  return {
    x: box.x + box.width / 2 + rodCentreX(rodIndex, rodCount) * scale,
    y: box.y + box.height / 2 - beadCentreY(rod, bead) * scale,
  };
}

/** A rod's beads in the SVG's order: the upper bead, then the lower ones from the beam down. */
const BEADS_ON_A_ROD: readonly BeadRef[] = [{ kind: "upper" }, ...LOWER_BEAD_INDEXES.map((index) => ({ kind: "lower" as const, index }))];
const AT_REST: RodState = { upper: false, lower: 0 };
const ALL_COUNTING: RodState = { upper: true, lower: 4 };

/** The number the hero's visible SVG abacus shows (see abacusDrawingValue). */
export async function svgAbacusValue(page: Page): Promise<number> {
  return abacusDrawingValue(page.locator(`${STAGE} [data-stage-visual="svg"] svg:visible`));
}

/**
 * The number an SVG abacus drawing shows (AbacusSvg: the hero's, or a Journey level's), read from
 * where its beads are drawn: each bead's centre, in the drawing's own units (y down), is nearer where
 * layout.ts puts it at rest or counting. The rods read as one whole number, whatever the unit rod:
 * 10.25 on a unit rod with two rods to its right reads 1025. While beads glide, this reads whatever
 * they are nearest; poll it for the number they settle on.
 */
export async function abacusDrawingValue(svg: Locator): Promise<number> {
  const centres = await svg.evaluate((drawing: SVGSVGElement) => {
    const toDrawing = drawing.getScreenCTM()?.inverse();
    if (!toDrawing) throw new Error("The SVG abacus is not rendered");
    // The hero marks its beads; a Journey abacus's are the children of its beads group (bead-css.ts).
    return [...drawing.querySelectorAll("use[data-bead], .journey-beads > use")].map((bead) => {
      const box = bead.getBoundingClientRect();
      return new DOMPoint(box.x + box.width / 2, box.y + box.height / 2).matrixTransform(toDrawing).y;
    });
  });
  const counting = centres.map((y, index) => {
    const bead = BEADS_ON_A_ROD[index % BEADS_ON_A_ROD.length];
    return Math.abs(y + beadCentreY(ALL_COUNTING, bead)) < Math.abs(y + beadCentreY(AT_REST, bead));
  });
  const rods = Array.from({ length: centres.length / BEADS_ON_A_ROD.length }, (_, rod) => {
    const [upper, ...lower] = counting.slice(rod * BEADS_ON_A_ROD.length, (rod + 1) * BEADS_ON_A_ROD.length);
    return { upper, lower: lower.filter(Boolean).length };
  });
  return rodsToNumber(rods);
}

/** Taps a bead as the device would: a finger on touch screens, the mouse elsewhere. */
export async function tapBead(page: Page, isMobile: boolean, rodIndex: number, rod: RodState, bead: BeadRef): Promise<void> {
  const { x, y } = await beadPoint(page, rodIndex, rod, bead);
  if (isMobile) await page.touchscreen.tap(x, y);
  else await page.mouse.click(x, y);
}

/**
 * WebGL 2 is there, so the page tries the 3D abacus, but no WebGL context can be made, as with a
 * blocked GPU or hardware acceleration off. Call before `goto`.
 */
export async function blockWebGLContexts(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const getContext = HTMLCanvasElement.prototype.getContext as (this: HTMLCanvasElement, type: string, options?: unknown) => unknown;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string, options?: unknown) {
      return type.startsWith("webgl") ? null : getContext.call(this, type, options);
    } as typeof HTMLCanvasElement.prototype.getContext;
  });
}

/** Strings found only in the 3D code's chunks: three.js itself, and React Three Fiber with the scene. */
const THREE_D_SIGNATURES = ["THREE.WebGLRenderer", "@react-three/fiber"];

/**
 * Starts recording which scripts the page fetches that carry the 3D code. Chunk names are hashes, so
 * each is recognised by its content. Call before `goto`; the returned function settles the record.
 */
export function recordThreeDScripts(page: Page): () => Promise<Set<string>> {
  const checks: Promise<string | null>[] = [];
  page.on("response", (response) => {
    if (response.request().resourceType() !== "script") return;
    checks.push(
      response.text().then(
        (body) => (THREE_D_SIGNATURES.some((signature) => body.includes(signature)) ? response.url() : null),
        () => null,
      ),
    );
  });
  return async () => new Set((await Promise.all(checks)).filter((url): url is string => url !== null));
}

/** Console warnings, errors and uncaught exceptions, from now on. */
export function recordConsoleProblems(page: Page): string[] {
  const problems: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error" || message.type() === "warning") problems.push(`${message.type()}: ${message.text()}`);
  });
  page.on("pageerror", (error) => problems.push(`pageerror: ${error.message}`));
  return problems;
}
