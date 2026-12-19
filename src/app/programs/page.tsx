import type { Metadata } from "next";
import { PlaceholderPage } from "@/components/pages/PlaceholderPage";

export const metadata: Metadata = { title: "Programs" };

export default function ProgramsPage() {
  return (
    <PlaceholderPage
      title="Programs"
      intro="Eight levels, from the starting line to the stars. The full guide to each level is on its way."
    />
  );
}
