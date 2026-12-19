import type { Metadata } from "next";
import { PlaceholderPage } from "@/components/pages/PlaceholderPage";

export const metadata: Metadata = { title: "Competitions" };

export default function CompetitionsPage() {
  return (
    <PlaceholderPage
      title="Competitions"
      intro="Our institute-wide competitions and past winners will be shown here very soon."
    />
  );
}
