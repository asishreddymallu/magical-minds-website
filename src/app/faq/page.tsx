import type { Metadata } from "next";
import { PlaceholderPage } from "@/components/pages/PlaceholderPage";

export const metadata: Metadata = { title: "FAQ" };

export default function FaqPage() {
  return (
    <PlaceholderPage
      title="Questions parents ask"
      intro="Answers to the questions we hear most are coming soon. In the meantime, just message us."
    />
  );
}
