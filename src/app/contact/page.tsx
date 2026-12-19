import type { Metadata } from "next";
import { PlaceholderPage } from "@/components/pages/PlaceholderPage";

export const metadata: Metadata = { title: "Contact" };

export default function ContactPage() {
  return (
    <PlaceholderPage
      title="Say hello"
      intro="Booking a free demo class will be right here. For now, WhatsApp or call us any time."
    />
  );
}
