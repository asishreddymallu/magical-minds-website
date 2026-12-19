// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { AbacusReadout } from "./AbacusReadout";

afterEach(cleanup);

describe("AbacusReadout", () => {
  it("says what the abacus shows, in words and digits", () => {
    render(<AbacusReadout value={627} />);

    expect(screen.getByText("The abacus shows")).toBeTruthy();
    expect(screen.getByText("627")).toBeTruthy();
  });

  it("groups digits the Indian way", () => {
    render(<AbacusReadout value={1234567} />);

    expect(screen.getByText("12,34,567")).toBeTruthy();
  });

  it("uses tabular digits so a changing number never changes width", () => {
    render(<AbacusReadout value={627} />);

    expect(screen.getByText("627").className).toContain("numerals");
  });
});
