// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { HeroAbacus, PHONE_RODS, WIDE_RODS } from "./HeroAbacus";

afterEach(cleanup);

const stage = (container: HTMLElement) => container.querySelector(".abacus-stage") as HTMLElement;
const rodCount = (svg: SVGSVGElement) => svg.querySelectorAll("use[data-bead]").length / 5;

describe("HeroAbacus (4a: the SVG placeholder and a static readout)", () => {
  it("draws a 5-rod abacus for phones and a 9-rod one for wider screens; CSS shows one", () => {
    const { container } = render(<HeroAbacus value={627} />);
    const svgs = [...stage(container).querySelectorAll("svg")];

    expect(svgs.map(rodCount)).toEqual([PHONE_RODS, WIDE_RODS]);
    expect(svgs[0].getAttribute("class")).toContain("md:hidden");
    expect(svgs[1].getAttribute("class")).toContain("md:block");
  });

  it("puts the drawing in the stage's SVG layer, which is always there", () => {
    const { container } = render(<HeroAbacus value={627} />);

    const layers = [...stage(container).children].map((layer) => layer.getAttribute("data-stage-visual"));
    expect(layers).toEqual(["svg"]);
  });

  it("names the figure with the value it shows", () => {
    render(<HeroAbacus value={627} />);

    expect(screen.getByRole("figure", { name: "The abacus shows 627" })).toBeTruthy();
  });

  it("refuses a value the phone abacus cannot show", () => {
    expect(() => render(<HeroAbacus value={123456} />)).toThrow(RangeError);
  });
});
