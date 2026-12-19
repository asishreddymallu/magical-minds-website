// @vitest-environment jsdom
import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { beadTransform } from "@/lib/abacus/bead-variables";
import { abacusGeometry, backPanel, beadCentreY, rodCentreX } from "@/lib/abacus/layout";
import { LOWER_BEAD_INDEXES, type BeadRef, type RodState } from "@/lib/abacus/model";
import { AbacusSvg } from "./AbacusSvg";

afterEach(cleanup);

const BEADS: BeadRef[] = [{ kind: "upper" }, ...LOWER_BEAD_INDEXES.map((index) => ({ kind: "lower" as const, index }))];
const AT_REST: RodState = { upper: false, lower: 0 };

function draw(rodCount: number, activeRod?: number, unitRod?: number) {
  const { container } = render(<AbacusSvg id="test" rodCount={rodCount} activeRod={activeRod} unitRod={unitRod} />);
  const svg = container.querySelector("svg")!;
  return { svg, beads: [...svg.querySelectorAll<SVGUseElement>("use[data-bead]")] };
}

/** The rods whose beam has a unit mark, read from where the marks are drawn. */
function markedRods(svg: SVGSVGElement, rodCount: number): number[] {
  const xs = [...svg.querySelectorAll("circle")].map((mark) => attr(mark, "cx"));
  return Array.from({ length: rodCount }, (_, rod) => rod).filter((rod) => xs.some((x) => Math.abs(x - rodCentreX(rod, rodCount)) < 1e-3));
}

const attr = (element: Element, name: string) => Number(element.getAttribute(name));

describe("AbacusSvg", () => {
  it("draws five beads on each rod", () => {
    expect(draw(9).beads).toHaveLength(45);
    expect(draw(5).beads).toHaveLength(25);
  });

  it("draws every bead at rest where layout.ts says (y points down in SVG)", () => {
    const { beads } = draw(9);

    for (let rod = 0; rod < 9; rod += 1) {
      BEADS.forEach((bead, beadIndex) => {
        const element = beads[rod * BEADS.length + beadIndex];
        expect(attr(element, "x")).toBeCloseTo(rodCentreX(rod, 9), 3);
        expect(attr(element, "y")).toBeCloseTo(-beadCentreY(AT_REST, bead), 3);
      });
    }
  });

  it("moves each bead by its rod's custom properties, counting rods from the units rod", () => {
    const { beads } = draw(5);

    for (let rod = 0; rod < 5; rod += 1) {
      BEADS.forEach((bead, beadIndex) => {
        expect(beads[rod * BEADS.length + beadIndex].style.transform).toBe(beadTransform(4 - rod, bead));
      });
    }
  });

  it("backs the window with the ivory panel, drawn first and reaching under the frame", () => {
    const { svg } = draw(9);
    const panel = svg.querySelector(":scope > :not(defs)")!;
    const { left, right, bottom, top } = backPanel(9);

    expect(panel.tagName).toBe("rect");
    expect(panel.getAttribute("class")).toBe("fill-ivory-deep");
    expect([attr(panel, "x"), attr(panel, "y")]).toEqual([expect.closeTo(left, 3), expect.closeTo(-top, 3)]);
    expect([attr(panel, "width"), attr(panel, "height")]).toEqual([expect.closeTo(right - left, 3), expect.closeTo(top - bottom, 3)]);
  });

  it("makes the upper bead of the units rod the red one by default", () => {
    const { beads } = draw(9);
    const red = beads.filter((bead) => bead.getAttribute("class")?.includes("fill-red"));

    expect(red).toHaveLength(1);
    expect(red[0]).toBe(beads[8 * BEADS.length]);
  });

  it("moves the red bead to the active rod", () => {
    const { beads } = draw(9, 6);

    expect(beads[6 * BEADS.length].getAttribute("class")).toContain("fill-red");
  });

  it("marks the units rod and every third rod from it, the rightmost rod by default", () => {
    expect(markedRods(draw(9).svg, 9)).toEqual([2, 5, 8]);
    expect(markedRods(draw(5).svg, 5)).toEqual([1, 4]);
  });

  it("marks a chosen units rod, for decimals (the Journey's 10.25 has its units on rod 2)", () => {
    expect(markedRods(draw(5, undefined, 2).svg, 5)).toEqual([2]);
  });

  it("draws the hero's abacus exactly as before when no units rod is given", () => {
    for (const rodCount of [5, 9]) {
      expect(draw(rodCount).svg.outerHTML).toBe(draw(rodCount, undefined, rodCount - 1).svg.outerHTML);
    }
  });

  it("frames the rods inside a viewBox centred on the abacus", () => {
    const { svg } = draw(9);
    const [x, y, width, height] = svg.getAttribute("viewBox")!.split(" ").map(Number);
    const geometry = abacusGeometry(9);

    expect(x + width / 2).toBeCloseTo(0, 3);
    expect(y + height / 2).toBeCloseTo(0, 3);
    expect(width).toBeGreaterThan(geometry.width);
    expect(height).toBeGreaterThan(geometry.height);
  });

  it("is decorative: hidden from assistive tech, with ids scoped to this drawing", () => {
    const { svg } = draw(5);

    expect(svg.getAttribute("aria-hidden")).toBe("true");
    for (const element of svg.querySelectorAll("[id]")) expect(element.id).toMatch(/^test-/);
  });
});
