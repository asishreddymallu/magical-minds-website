import type { Metadata } from "next";
import { PlaceholderPage } from "@/components/pages/PlaceholderPage";

export const metadata: Metadata = { title: "About" };

export default function AboutPage() {
  return (
    <PlaceholderPage
      title="About us"
      intro="Latha's story and how we teach are coming soon. Until then, say hello and we'll tell you all about it."
    />
  );
}
