import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { StillCapture } from "./StillCapture";

export const metadata: Metadata = {
  title: "Abacus still capture",
  robots: { index: false, follow: false },
};

/**
 * Development only: draws the 3D abacus at rest on the intro value, at one still's exact pixel size,
 * for `npm run capture:still` (tests/capture/abacus-still.capture.ts). Production builds answer 404.
 */
export default function AbacusStillPage() {
  if (process.env.NODE_ENV === "production") notFound();
  return <StillCapture />;
}
