// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { rodColumns } from "@/lib/abacus/framing";
import { numberToRods } from "@/lib/abacus/model";
import { RodControls, type RodControlsProps } from "./RodControls";

afterEach(cleanup);

function setup(overrides: Partial<RodControlsProps> = {}) {
  const props: RodControlsProps = {
    rods: numberToRods(627, 5),
    activeRod: 4,
    label: "Abacus",
    describedBy: "help",
    onCommand: vi.fn(),
    onFocusRod: vi.fn(),
    onFocusChange: vi.fn(),
    onFocusLost: vi.fn(),
    ...overrides,
  };
  const view = render(
    <>
      <p id="help">Arrow keys</p>
      <RodControls {...props} />
      <button type="button">After</button>
    </>,
  );
  return { props, ...view };
}

describe("RodControls", () => {
  it("is one group with a spinbutton per rod, named by place and valued by digit", () => {
    setup();

    expect(screen.getByRole("group", { name: "Abacus" })).toBeTruthy();
    // On the rods themselves, where the focus lands: a description on the group alone can go unread.
    const rods = screen.getAllByRole("spinbutton", { description: "Arrow keys" });
    expect(rods).toHaveLength(5);
    expect(rods.map((rod) => rod.getAttribute("aria-label"))).toEqual([
      "Ten thousands rod",
      "Thousands rod",
      "Hundreds rod",
      "Tens rod",
      "Ones rod",
    ]);
    const hundreds = rods[2];
    expect(hundreds.getAttribute("aria-valuenow")).toBe("6");
    expect(hundreds.getAttribute("aria-valuetext")).toBe("6 hundreds");
    expect(hundreds.getAttribute("aria-valuemin")).toBe("0");
    expect(hundreds.getAttribute("aria-valuemax")).toBe("9");
  });

  it("puts only the active rod in the Tab order (roving tabindex)", () => {
    setup({ activeRod: 2 });

    const tabIndexes = screen.getAllByRole("spinbutton").map((rod) => rod.tabIndex);
    expect(tabIndexes).toEqual([-1, -1, 0, -1, -1]);
  });

  it.each([
    ["ArrowUp", { kind: "step", delta: 1 }],
    ["ArrowDown", { kind: "step", delta: -1 }],
    ["ArrowLeft", { kind: "moveFocus", delta: -1 }],
    ["PageUp", { kind: "upper", counting: true }],
    ["Home", { kind: "setDigit", digit: 0 }],
    ["End", { kind: "setDigit", digit: 9 }],
    ["7", { kind: "setDigit", digit: 7 }],
  ])("turns %s into a command and keeps the page from scrolling", (key, command) => {
    const { props } = setup();
    const units = screen.getByRole("spinbutton", { name: "Ones rod" });

    const handled = !fireEvent.keyDown(units, { key });
    expect(props.onCommand).toHaveBeenCalledWith(command);
    expect(handled).toBe(true);
  });

  it("leaves Tab and shortcuts to the browser", () => {
    const { props } = setup();
    const units = screen.getByRole("spinbutton", { name: "Ones rod" });

    expect(fireEvent.keyDown(units, { key: "Tab" })).toBe(true);
    expect(fireEvent.keyDown(units, { key: "ArrowUp", ctrlKey: true })).toBe(true);
    expect(props.onCommand).not.toHaveBeenCalled();
  });

  it("follows the active rod with the keyboard focus", () => {
    const { props, rerender } = setup({ activeRod: 4 });
    screen.getByRole("spinbutton", { name: "Ones rod" }).focus();

    rerender(
      <>
        <p id="help">Arrow keys</p>
        <RodControls {...props} activeRod={3} />
        <button type="button">After</button>
      </>,
    );
    expect(document.activeElement?.getAttribute("aria-label")).toBe("Tens rod");
  });

  it("reports which rod has focus, and when focus leaves the abacus", () => {
    const { props } = setup({ activeRod: 4 });

    fireEvent.focus(screen.getByRole("spinbutton", { name: "Tens rod" }));
    expect(props.onFocusRod).toHaveBeenCalledWith(3);
    expect(props.onFocusChange).toHaveBeenLastCalledWith(true);

    fireEvent.blur(screen.getByRole("spinbutton", { name: "Tens rod" }), {
      relatedTarget: screen.getByRole("button", { name: "After" }),
    });
    expect(props.onFocusChange).toHaveBeenLastCalledWith(false);
  });

  it("keeps the focused rod on its place when rods come and go on the left (crossing 768px)", () => {
    const { props, rerender } = setup({ rods: numberToRods(627, 5), activeRod: 4 });
    const ones = screen.getByRole("spinbutton", { name: "Ones rod" });
    ones.focus();

    rerender(
      <>
        <p id="help">Arrow keys</p>
        <RodControls {...props} rods={numberToRods(627, 9)} activeRod={8} />
        <button type="button">After</button>
      </>,
    );
    expect(screen.getAllByRole("spinbutton")).toHaveLength(9);
    expect(document.activeElement).toBe(ones);
    expect(ones.getAttribute("aria-label")).toBe("Ones rod");
  });

  it("hands the focus on when the rods go away while one of them has it", () => {
    const { props, rerender } = setup();
    screen.getByRole("spinbutton", { name: "Ones rod" }).focus();

    rerender(
      <>
        <p id="help">Arrow keys</p>
        <button type="button">After</button>
      </>,
    );
    expect(props.onFocusChange).toHaveBeenLastCalledWith(false);
    expect(props.onFocusLost).toHaveBeenCalledTimes(1);
  });

  it("leaves the focus alone when the rods go away without it", () => {
    const { props, rerender } = setup();
    screen.getByRole("button", { name: "After" }).focus();

    rerender(
      <>
        <p id="help">Arrow keys</p>
        <button type="button">After</button>
      </>,
    );
    expect(props.onFocusLost).not.toHaveBeenCalled();
  });

  it("places each rod's target over its column of the drawing", () => {
    setup();
    const [column] = rodColumns(5);
    const first = screen.getAllByRole("spinbutton")[0];

    expect(first.style.left).toBe(`${column.left * 100}%`);
    expect(first.style.width).toBe(`${column.width * 100}%`);
    expect(first.style.top).toBe(`${column.top * 100}%`);
    expect(first.style.height).toBe(`${column.height * 100}%`);
  });
});
