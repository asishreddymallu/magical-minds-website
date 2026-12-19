import { MailIcon, PhoneIcon, SocialIcon, WhatsAppIcon } from "@/components/ui/icons";
import { NewTabHint } from "@/components/ui/NewTabHint";
import { CONTACT, SOCIAL_LINKS, WHATSAPP } from "@/content/site";
import { buildWhatsAppUrl } from "@/lib/whatsapp";

const WHATSAPP_URL = buildWhatsAppUrl(WHATSAPP.number, WHATSAPP.message);
const HEADING_ID = "menu-contact-heading";

/** 52px tall (DESIGN.md §8: menu tap targets on phones), white until hovered. */
const ROW_CLASSES = "flex min-h-13 items-center gap-3 rounded-2xl px-3 text-white ui-transition hover:text-gold";
const SOCIAL_CLASSES =
  "grid size-13 place-items-center rounded-full text-white ui-transition hover:bg-white/10 hover:text-gold";

/**
 * The bottom of the phone menu: phone, WhatsApp, email and the social links, so a parent can reach
 * the academy without leaving the sheet. `mt-auto` pins it to the bottom edge of a tall screen;
 * on a short one it simply follows Login and the sheet scrolls.
 */
export function MobileMenuContact() {
  return (
    <section data-menu-contact aria-labelledby={HEADING_ID} className="mt-auto pt-6">
      <div className="border-t border-white/10 pt-3">
        {/* The social icons share the heading's row, which keeps the whole block short enough to fit a 812px phone. */}
        <div className="flex items-center justify-between">
          <h2 id={HEADING_ID} className="px-3 text-small font-bold tracking-wider text-gold uppercase">
            Say hello
          </h2>
          <ul className="flex gap-1">
            {SOCIAL_LINKS.map((social) => (
              <li key={social.network}>
                <a href={social.href} target="_blank" rel="noopener noreferrer" className={SOCIAL_CLASSES}>
                  <SocialIcon network={social.network} />
                  <span className="sr-only">{social.label}</span>
                  <NewTabHint />
                </a>
              </li>
            ))}
          </ul>
        </div>
        <ul className="mt-1 flex flex-col sm:flex-row sm:flex-wrap sm:gap-x-6">
          <li>
            <a href={CONTACT.phoneHref} className={ROW_CLASSES}>
              <PhoneIcon className="text-gold" />
              {CONTACT.phoneDisplay}
            </a>
          </li>
          <li>
            <a href={WHATSAPP_URL} target="_blank" rel="noopener noreferrer" className={ROW_CLASSES}>
              <WhatsAppIcon className="text-gold" />
              WhatsApp
              <NewTabHint />
            </a>
          </li>
          <li>
            <a href={CONTACT.emailHref} className={ROW_CLASSES}>
              <MailIcon className="text-gold" />
              {CONTACT.email}
            </a>
          </li>
        </ul>
      </div>
    </section>
  );
}
