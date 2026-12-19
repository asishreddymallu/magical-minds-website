// @vitest-environment jsdom
import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { abacusGeometry, beadCentreY, rodCentreX } from "@/lib/abacus/layout";
import { LOWER_BEAD_INDEXES, numberToRods, type BeadRef } from "@/lib/abacus/model";
import { AbacusSvg } from "./AbacusSvg";

afterEach(cleanup);

const BEADS: BeadRef[] = [{ kind: "upper" }, ...LOWER_BEAD_INDEXES.map((index) => ({ kind: "lower" as const, index }))];

function draw(value: number, rodCount: number, activeRod?: number) {
  const rods = numberToRods(value, rodCount);
  const { container } = render(<AbacusSvg id="test" rods={rods} activeRod={activeRod} />);
  const svg = container.querySelector("svg")!;
  return { rods, svg, beads: [...svg.querySelectorAll("use[data-bead]")] };
}

const attr = (element: Element, name: string) => Number(element.getAttribute(name));

describe("AbacusSvg", () => {
  it("draws five beads on each rod", () => {
    expect(draw(627, 9).beads).toHaveLength(45);
    expect(draw(627, 5).beads).toHaveLength(25);
  });

  it("puts every bead where layout.ts says for the number shown (y points down in SVG)", () => {
    const { rods, beads } = draw(627, 9);

    rods.forEach((rod, rodIndex) => {
      BEADS.forEach((bead, beadIndex) => {
        const element = beads[rodIndex * BEADS.length + beadIndex];
        expect(attr(element, "x")).toBeCloseTo(rodCentreX(rodIndex, rods.length), 3);
        expect(attr(element, "y")).toBeCloseTo(-beadCentreY(rod, bead), 3);
      });
    });
  });

  it("shows a different picture for a different number", () => {
    const sixHundred = draw(600, 9).beads.map((bead) => bead.getAttribute("y"));
    cleanup();
    const sixTwentySeven = draw(627, 9).beads.map((bead) => bead.getAttribute("y"));

    expect(sixTwentySeven).not.toEqual(sixHundred);
  });

  it("makes the upper bead of the units rod the red one by default", () => {
    const { beads } = draw(627, 9);
    const red = beads.filter((bead) => bead.getAttribute("class")?.includes("fill-red"));

    expect(red).toHaveLength(1);
    expect(red[0]).toBe(beads[8 * BEADS.length]);
  });

  it("moves the red bead to the active rod", () => {
    const { beads } = draw(627, 9, 6);

    expect(beads[6 * BEADS.length].getAttribute("class")).toContain("fill-red");
  });

  it("frames the rods inside a viewBox centred on the abacus", () => {
    const { svg } = draw(627, 9);
    const [x, y, width, height] = svg.getAttribute("viewBox")!.split(" ").map(Number);
    const geometry = abacusGeometry(9);

    expect(x + width / 2).toBeCloseTo(0, 3);
    expect(y + height / 2).toBeCloseTo(0, 3);
    expect(width).toBeGreaterThan(geometry.width);
    expect(height).toBeGreaterThan(geometry.height);
  });

  it("is decorative: hidden from assistive tech, with ids scoped to this drawing", () => {
    const { svg } = draw(627, 5);

    expect(svg.getAttribute("aria-hidden")).toBe("true");
    for (const element of svg.querySelectorAll("[id]")) expect(element.id).toMatch(/^test-/);
  });
});
