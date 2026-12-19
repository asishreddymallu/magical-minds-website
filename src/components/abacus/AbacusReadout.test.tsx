// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { AbacusReadout } from "./AbacusReadout";

afterEach(cleanup);

const liveDigits = (container: HTMLElement) =>
  container.querySelector('[data-abacus-only="live"] [aria-hidden="true"]') as HTMLElement;

describe("AbacusReadout", () => {
  it("says what the abacus shows, in words and digits", () => {
    const { container } = render(<AbacusReadout value={627} stillValue={627} />);

    expect(screen.getByText("The abacus shows")).toBeTruthy();
    expect(liveDigits(container).textContent).toBe("627");
  });

  it("groups digits the Indian way", () => {
    const { container } = render(<AbacusReadout value={1234567} stillValue={627} />);

    expect(liveDigits(container).textContent).toBe("12,34,567");
  });

  it("hides the scrambling digits from screen readers and gives them a plain copy", () => {
    const { container } = render(<AbacusReadout value={630} stillValue={627} />);

    const copy = container.querySelector('[data-abacus-only="live"] .sr-only');
    expect(copy?.textContent).toBe("630");
    expect(liveDigits(container).getAttribute("aria-hidden")).toBe("true");
  });

  it("carries the still's value for the paths that show the picture", () => {
    const { container } = render(<AbacusReadout value={0} stillValue={627} />);

    expect(container.querySelector('[data-abacus-only="still"]')?.textContent).toBe("627");
  });

  it("uses tabular digits so a changing number never changes width", () => {
    const { container } = render(<AbacusReadout value={627} stillValue={627} />);

    expect(liveDigits(container).closest(".numerals")).toBeTruthy();
  });
});
