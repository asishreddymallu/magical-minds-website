import type { Metadata } from "next";
import { ContactChannels } from "@/components/pages/contact/ContactChannels";
import { DemoSlot } from "@/components/pages/contact/DemoSlot";
import { StudentLogin } from "@/components/pages/contact/StudentLogin";
import { InnerPage } from "@/components/pages/InnerPage";
import { REPLY_HOURS } from "@/content/contact";
import { CONTACT_ENTRIES } from "@/content/pages";
import { CONTACT_DETAILS } from "@/content/site";
import { hasAnyChannel } from "@/lib/content/contact-gate";
import { DEMO_FORM_GATE } from "@/lib/demo/form-gate";
import { DEMO_WHATSAPP_URL, PUBLIC_CONTACT, metadataFor, modeOf } from "@/lib/content/site-content";
import { publicEnv } from "@/lib/env/public-env";
import { bookDemo } from "./actions";

export const metadata: Metadata = metadataFor("contact");

/**
 * Contact (docs/PLAN.md, Phase 7c, 8c): the booking slot first, then the ways to reach the academy and a way
 * in for students. Every channel is gated on its own (D25), and so are the reply hours. The slot holds the
 * booking form while its gate is open (/privacy served, the form's settings complete: form-gate.ts), and
 * otherwise a WhatsApp message to book a demo, or, without a published WhatsApp number, an honest line. A
 * production page without the form, or with no direct channel at all, is a launch blocker (`npm run check:launch`).
 */
export default function ContactPage() {
  const anyChannel = hasAnyChannel(PUBLIC_CONTACT);
  const hoursMode = modeOf(REPLY_HOURS.published, [REPLY_HOURS]);
  return (
    <InnerPage page="contact" actions={null}>
      <DemoSlot
        whatsappUrl={DEMO_WHATSAPP_URL}
        otherChannels={anyChannel}
        placeholder={modeOf(CONTACT_DETAILS.published, [CONTACT_DETAILS.whatsapp]) === "placeholder"}
        form={DEMO_FORM_GATE.open ? { action: bookDemo, siteKey: DEMO_FORM_GATE.siteKey } : undefined}
      />
      {anyChannel ? (
        <ContactChannels
          contact={PUBLIC_CONTACT}
          replyHours={hoursMode === "hidden" ? undefined : REPLY_HOURS}
          placeholder={hoursMode === "placeholder" || modeOf(CONTACT_DETAILS.published, CONTACT_ENTRIES) === "placeholder"}
        />
      ) : null}
      <StudentLogin portalUrl={publicEnv.NEXT_PUBLIC_PORTAL_URL} />
    </InnerPage>
  );
}
