import type { Metadata } from "next";
import { ClassFormat } from "@/components/pages/programs/ClassFormat";
import { LevelRows } from "@/components/pages/programs/LevelRows";
import { InnerPage } from "@/components/pages/InnerPage";
import { metadataFor } from "@/lib/content/site-content";

export const metadata: Metadata = metadataFor("programs");

/**
 * Programs (docs/PLAN.md, Phase 7b): the eight levels, each in its Journey sky with a sum like its
 * own, then how every level is taught. Each level's skills, ages and duration wait behind the publish
 * gate (src/content/programs.ts); the levels, their names, scenes and sums are real.
 */
export default function Page() {
  return (
    <InnerPage page="programs">
      <LevelRows />
      <ClassFormat />
    </InnerPage>
  );
}
