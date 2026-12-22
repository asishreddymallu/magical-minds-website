import { MailIcon, PhoneIcon, SocialIcon, WhatsAppIcon } from "@/components/ui/icons";
import { NewTabHint } from "@/components/ui/NewTabHint";
import { hasDirectChannel, type PublicContact } from "@/lib/content/contact-gate";
const HEADING_ID = "menu-contact-heading";

/** 52px tall (DESIGN.md §8: menu tap targets on phones), white until hovered. */
const ROW_CLASSES = "flex min-h-13 items-center gap-3 rounded-2xl px-3 text-white ui-transition hover:text-gold";
const SOCIAL_CLASSES =
  "grid size-13 place-items-center rounded-full text-white ui-transition hover:bg-white/10 hover:text-gold";

/**
 * The bottom of the phone menu: phone, WhatsApp, email and the social links, so a parent can reach
 * the academy without leaving the sheet. `mt-auto` pins it to the bottom edge of a tall screen;
 * on a short one it simply follows Login and the sheet scrolls. Only the channels this build may show
 * are drawn (docs/PLAN.md, Phase 7, D25); with none, the block is left out.
 */
export function MobileMenuContact({ contact }: { contact: PublicContact }) {
  const { phone, email, whatsappUrl, socials } = contact;
  if (!hasDirectChannel(contact) && socials.length === 0) return null;
  return (
    <section data-menu-contact aria-labelledby={HEADING_ID} className="mt-auto pt-6">
      <div className="border-t border-white/10 pt-3">
        {/* The social icons share the heading's row, which keeps the whole block short enough to fit a 812px phone. */}
        <div className="flex items-center justify-between">
          <h2 id={HEADING_ID} className="px-3 text-small font-bold tracking-wider text-gold uppercase">
            Say hello
          </h2>
          {socials.length > 0 ? (
            <ul className="flex gap-1">
              {socials.map((social) => (
                <li key={social.network}>
                  <a href={social.href} target="_blank" rel="noopener noreferrer" className={SOCIAL_CLASSES}>
                    <SocialIcon network={social.network} />
                    <span className="sr-only">{social.label}</span>
                    <NewTabHint />
                  </a>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
        {/* Each list is drawn only with something in it: an empty one reads as "list, 0 items". */}
        {hasDirectChannel(contact) ? (
          <ul className="mt-1 flex flex-col sm:flex-row sm:flex-wrap sm:gap-x-6">
            {phone ? (
              <li>
                <a href={phone.href} className={ROW_CLASSES}>
                  <PhoneIcon className="text-gold" />
                  {phone.label}
                </a>
              </li>
            ) : null}
            {whatsappUrl ? (
              <li>
                <a href={whatsappUrl} target="_blank" rel="noopener noreferrer" className={ROW_CLASSES}>
                  <WhatsAppIcon className="text-gold" />
                  WhatsApp
                  <NewTabHint />
                </a>
              </li>
            ) : null}
            {email ? (
              <li>
                <a href={email.href} className={ROW_CLASSES}>
                  <MailIcon className="text-gold" />
                  {email.label}
                </a>
              </li>
            ) : null}
          </ul>
        ) : null}
      </div>
    </section>
  );
}
