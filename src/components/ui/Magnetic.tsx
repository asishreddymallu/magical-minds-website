"use client";

import { motion, useSpring } from "motion/react";
import { useRef, type PointerEvent, type ReactNode } from "react";
import { cx } from "@/lib/cx";
import { SPRING } from "@/lib/motion/tokens";

/** DESIGN.md §6, "Magnetic buttons": primary CTAs, desktop only; and never under reduced motion. */
export const MAGNETIC_QUERY =
  "(min-width: 1024px) and (hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)";

/** The share of the cursor's offset from the button's centre that the button follows… */
const PULL = 0.3;
/** …up to this far (px) on each axis: it leans towards the cursor and never leaves its place. */
const REACH_PX = 8;

const { stiffness, damping } = SPRING;

/** How far (px) the button leans on one axis for a cursor `offset` px from its centre. */
export function magneticPull(offset: number): number {
  return Math.min(REACH_PX, Math.max(-REACH_PX, offset * PULL));
}

interface MagneticProps {
  children: ReactNode;
  className?: string;
}

/**
 * Leans its child, a primary CTA, towards a mouse moving over it and springs back when the mouse
 * leaves. Transform only, on a wrapper that adds nothing to read or focus; a one-cell grid, so the
 * child keeps its width (full width in the phone column of CTAs). Touch, pens, smaller screens and
 * reduced motion get the plain button.
 */
export function Magnetic({ children, className }: MagneticProps) {
  const x = useSpring(0, { stiffness, damping });
  const y = useSpring(0, { stiffness, damping });
  const desktopMouse = useRef<MediaQueryList | null>(null);

  const onPointerMove = (event: PointerEvent<HTMLSpanElement>) => {
    if (event.pointerType !== "mouse") return;
    desktopMouse.current ??= window.matchMedia(MAGNETIC_QUERY);
    if (!desktopMouse.current.matches) return;
    // The box includes the lean it already has; measure from where the button sits at rest.
    const box = event.currentTarget.getBoundingClientRect();
    x.set(magneticPull(event.clientX - (box.left + box.width / 2 - x.get())));
    y.set(magneticPull(event.clientY - (box.top + box.height / 2 - y.get())));
  };

  const onPointerLeave = () => {
    x.set(0);
    y.set(0);
  };

  return (
    <motion.span
      style={{ x, y }}
      onPointerMove={onPointerMove}
      onPointerLeave={onPointerLeave}
      className={cx("grid", className)}
    >
      {children}
    </motion.span>
  );
}
