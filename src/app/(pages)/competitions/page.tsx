import type { Metadata } from "next";
import { InnerPage } from "@/components/pages/InnerPage";
import { metadataFor } from "@/lib/content/site-content";

export const metadata: Metadata = metadataFor("competitions");

/** Its sections arrive in Phase 7b–7d (docs/PLAN.md); until then, the intro and the demo call. */
export default function Page() {
  return <InnerPage page="competitions" />;
}
