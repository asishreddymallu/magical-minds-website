"use client";

/**
 * The abacus for keyboards and screen readers (docs/PLAN.md, Phase 4 "Bead interaction rules"): one
 * Tab stop (role="group", roving tabindex) holding a spinbutton per rod, each laid exactly over its
 * rod's column of the drawing (framing.ts), so the focus ring frames the beads it moves.
 *
 * ←/→ pick a rod, ↑/↓ add or take away 1, PageUp/PageDown move the upper bead, Home sets 0, End 9,
 * and 0–9 set the digit (input.ts). The overlay never catches the pointer: taps go to the canvas.
 */
import { useEffect, useLayoutEffect, useRef, type CSSProperties, type FocusEvent, type KeyboardEvent } from "react";
import { abacusView, rodColumns } from "@/lib/abacus/framing";
import { keyToCommand, type KeyCommand } from "@/lib/abacus/input";
import { rodLabel, rodValueText } from "@/lib/abacus/labels";
import { MAX_DIGIT, rodToDigit, type AbacusState } from "@/lib/abacus/model";

export interface RodControlsProps {
  rods: AbacusState;
  activeRod: number;
  /** The group's accessible name. */
  label: string;
  /** Id of the element that explains the keys: each rod points to it, as that is where focus lands. */
  describedBy: string;
  onCommand: (command: KeyCommand) => void;
  onFocusRod: (rod: number) => void;
  /** Focus entered (true) or left (false) the abacus. */
  onFocusChange: (focused: boolean) => void;
  /**
   * The rods are leaving the page (WebGL lost, reduced motion switched on) while one has focus:
   * put the focus somewhere that stays, or it falls back to the top of the page.
   */
  onFocusLost: () => void;
}

const percent = (fraction: number) => `${fraction * 100}%`;

export function RodControls(props: RodControlsProps) {
  const { rods, activeRod, label, describedBy, onCommand, onFocusRod, onFocusChange, onFocusLost } = props;
  const group = useRef<HTMLDivElement>(null);
  const view = abacusView(rods.length);
  const columns = rodColumns(rods.length);
  const focusHandlers = useRef({ onFocusChange, onFocusLost });

  useLayoutEffect(() => {
    focusHandlers.current = { onFocusChange, onFocusLost };
  });

  // Leaving with the focus inside: no blur event comes for a removed element, so say so here, while
  // the rods are still on the page, and hand the focus on.
  useLayoutEffect(() => {
    const element = group.current;
    const handlers = focusHandlers;
    return () => {
      if (!element?.contains(document.activeElement)) return;
      handlers.current.onFocusChange(false);
      handlers.current.onFocusLost();
    };
  }, []);

  // Arrow keys move the active rod; the keyboard focus follows it.
  useEffect(() => {
    const element = group.current;
    if (!element?.contains(document.activeElement)) return;
    const next = element.querySelector<HTMLElement>(`[data-rod="${activeRod}"]`);
    if (next && next !== document.activeElement) next.focus();
  }, [activeRod]);

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const command = keyToCommand(event.key);
    if (!command) return;
    event.preventDefault();
    onCommand(command);
  };

  const onFocus = (event: FocusEvent<HTMLDivElement>) => {
    const rod = Number((event.target as HTMLElement).dataset.rod);
    if (Number.isInteger(rod) && rod !== activeRod) onFocusRod(rod);
    onFocusChange(true);
  };

  const onBlur = (event: FocusEvent<HTMLDivElement>) => {
    if (!group.current?.contains(event.relatedTarget as Node | null)) onFocusChange(false);
  };

  return (
    <div
      ref={group}
      role="group"
      aria-label={label}
      className="abacus-controls"
      style={{ "--abacus-view-ratio": view.width / view.height } as CSSProperties}
      onKeyDown={onKeyDown}
      onFocus={onFocus}
      onBlur={onBlur}
    >
      {rods.map((rod, index) => {
        const digit = rodToDigit(rod);
        const column = columns[index];
        return (
          <div
            // Keyed by place (0 is the ones rod): across 768px rods come and go on the left, and a
            // focused rod must stay the same element, on the same place.
            key={rods.length - 1 - index}
            data-rod={index}
            role="spinbutton"
            tabIndex={index === activeRod ? 0 : -1}
            aria-label={rodLabel(index, rods.length)}
            aria-describedby={describedBy}
            aria-valuemin={0}
            aria-valuemax={MAX_DIGIT}
            aria-valuenow={digit}
            aria-valuetext={rodValueText(digit, index, rods.length)}
            className="abacus-rod"
            style={{
              left: percent(column.left),
              width: percent(column.width),
              top: percent(column.top),
              height: percent(column.height),
            }}
          />
        );
      })}
    </div>
  );
}
