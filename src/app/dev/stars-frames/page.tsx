import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { StarsFrames } from "./StarsFrames";

export const metadata: Metadata = {
  title: "Stars finale frames",
  robots: { index: false, follow: false },
};

/**
 * Development only: draws the Stars finale one frame at a time, for `npm run capture:frames`
 * (docs/PLAN.md, Phase 5d). Production builds answer 404.
 */
export default function StarsFramesPage() {
  if (process.env.NODE_ENV === "production") notFound();
  return <StarsFrames />;
}
