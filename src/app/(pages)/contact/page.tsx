import type { Metadata } from "next";
import { LoginButton } from "@/components/layout/LoginButton";
import { InnerPage } from "@/components/pages/InnerPage";
import { metadataFor } from "@/lib/content/site-content";
import { publicEnv } from "@/lib/env/public-env";

export const metadata: Metadata = metadataFor("contact");

/**
 * The channels and the booking form's slot arrive in Phase 7c, the form in Phase 8 (docs/PLAN.md); until
 * then, the intro and Login for families who already study with the academy.
 */
export default function ContactPage() {
  return <InnerPage page="contact" actions={<LoginButton href={publicEnv.NEXT_PUBLIC_PORTAL_URL} />} />;
}
