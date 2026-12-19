import type { Metadata } from "next";
import { PlaceholderPage } from "@/components/pages/PlaceholderPage";

export const metadata: Metadata = { title: "Gallery" };

export default function GalleryPage() {
  return (
    <PlaceholderPage
      title="Gallery"
      intro="Trophies, big wins and happy class moments are on their way. Check back soon."
    />
  );
}
