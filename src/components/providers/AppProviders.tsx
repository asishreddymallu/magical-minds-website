"use client";

import { MotionConfig } from "motion/react";
import type { ReactNode } from "react";
import { MenuStateProvider } from "@/components/layout/menu-state";
import { DURATION, EASE } from "@/lib/motion/tokens";
import { HydrationSignal } from "./HydrationSignal";
import { SmoothScroll } from "./SmoothScroll";

/** Brand defaults for every Motion animation; specific components can still override them. */
const MOTION_DEFAULTS = { duration: DURATION.base, ease: EASE.outExpo } as const;

interface AppProvidersProps {
  children: ReactNode;
}

export function AppProviders({ children }: AppProvidersProps) {
  return (
    <MotionConfig reducedMotion="user" transition={MOTION_DEFAULTS}>
      <MenuStateProvider>
        <SmoothScroll>{children}</SmoothScroll>
      </MenuStateProvider>
      <HydrationSignal />
    </MotionConfig>
  );
}
