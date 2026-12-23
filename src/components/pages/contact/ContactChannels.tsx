import { PageSection } from "@/components/pages/PageSection";
import { PageStyle } from "@/components/pages/PageStyle";
import { NewTabHint } from "@/components/ui/NewTabHint";
import { CONTACT_CHANNELS_SECTION, type ReplyHours } from "@/content/contact";
import type { PublicContact } from "@/lib/content/contact-gate";
import { CHANNELS_CSS } from "./contact-css";

interface ContactChannelsProps {
  /** The channels this build may show (D25): a row for each one that is there. */
  contact: PublicContact;
  /** When the academy replies; left out unless it is published (or this build shows placeholders). */
  replyHours?: ReplyHours;
  /** The channels or the reply hours are stand-ins, shown only in a build that shows placeholders: say so. */
  placeholder: boolean;
}

const EXTERNAL = { target: "_blank", rel: "noopener noreferrer" } as const;

/**
 * The ways to reach the academy (docs/PLAN.md, Phase 7c): WhatsApp, phone, email and its social profiles,
 * each a row that is drawn only when the academy has confirmed it, then the hours it replies in. Each row
 * says what it is in `data-channel`, which the launch check reads (scripts/check-published-build.mjs):
 * a page with none of whatsapp, phone or email is a launch blocker. Drawn only when there is a channel to list.
 */
export function ContactChannels({ contact, replyHours, placeholder }: ContactChannelsProps) {
  const { whatsappUrl, phone, email, socials } = contact;
  const copy = CONTACT_CHANNELS_SECTION;
  return (
    <PageSection id={copy.id} eyebrow={copy.eyebrow} heading={copy.heading} placeholder={placeholder}>
      <PageStyle css={CHANNELS_CSS} />
      <ul role="list" className="channels">
        {whatsappUrl ? (
          <li data-channel="whatsapp" className="channel">
            <h3 className="channel-name text-h3">{copy.whatsApp}</h3>
            <p>
              <a href={whatsappUrl} className="channel-link text-body-lg" {...EXTERNAL}>
                {copy.whatsAppLink}
                <NewTabHint />
              </a>
            </p>
          </li>
        ) : null}
        {phone ? (
          <li data-channel="phone" className="channel">
            <h3 className="channel-name text-h3">{copy.phone}</h3>
            <p>
              <a href={phone.href} className="channel-link text-body-lg">
                {phone.label}
              </a>
            </p>
          </li>
        ) : null}
        {email ? (
          <li data-channel="email" className="channel">
            <h3 className="channel-name text-h3">{copy.email}</h3>
            <p>
              <a href={email.href} className="channel-link text-body-lg">
                {email.label}
              </a>
            </p>
          </li>
        ) : null}
        {socials.length > 0 ? (
          <li data-channel="social" className="channel">
            <h3 className="channel-name text-h3">{copy.social}</h3>
            <ul role="list" className="channel-socials">
              {socials.map((link) => (
                <li key={link.label}>
                  <a href={link.href} className="channel-link text-body-lg" {...EXTERNAL}>
                    {link.label}
                    <NewTabHint />
                  </a>
                </li>
              ))}
            </ul>
          </li>
        ) : null}
        {replyHours ? (
          <li data-channel="hours" className="channel">
            <h3 className="channel-name text-h3">{copy.replyHours}</h3>
            <p className="text-body-lg">{replyHours.text}</p>
          </li>
        ) : null}
      </ul>
    </PageSection>
  );
}
