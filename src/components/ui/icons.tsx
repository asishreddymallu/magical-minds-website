import type { ReactElement, ReactNode } from "react";
import type { SocialNetwork } from "@/content/site";
import { cx } from "@/lib/cx";

interface IconProps {
  className?: string;
}

/** Shared by every icon: decorative (the link around it carries the name) and coloured by `currentColor`. */
function Icon({ className, children }: IconProps & { children: ReactNode }) {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      focusable="false"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={cx("size-6 shrink-0", className)}
    >
      {children}
    </svg>
  );
}

export function PhoneIcon({ className }: IconProps) {
  return (
    <Icon className={className}>
      <path d="M5.5 3.5h3l1.5 4-2 1.3a11 11 0 0 0 5.2 5.2l1.3-2 4 1.5v3a2 2 0 0 1-2.2 2A15.5 15.5 0 0 1 3.5 5.7a2 2 0 0 1 2-2.2Z" />
    </Icon>
  );
}

export function MailIcon({ className }: IconProps) {
  return (
    <Icon className={className}>
      <rect x="3" y="5" width="18" height="14" rx="3" />
      <path d="m4 7.5 8 6 8-6" />
    </Icon>
  );
}

export function WhatsAppIcon({ className }: IconProps) {
  return (
    <Icon className={className}>
      <path d="M12 2.5a9.5 9.5 0 0 0-8.1 14.4L2.5 21.5l4.8-1.3A9.5 9.5 0 1 0 12 2.5Z" />
      <path d="M8.6 7.6c-.6.9-.2 2.5 1.5 4.5s3.6 2.7 4.8 2.2l.9-1.2-2-1.6-.8.7c-.7-.3-1.5-1-1.9-1.8l.7-.8-1.5-2.1Z" fill="currentColor" stroke="none" />
    </Icon>
  );
}

function InstagramIcon({ className }: IconProps) {
  return (
    <Icon className={className}>
      <rect x="3.5" y="3.5" width="17" height="17" rx="5" />
      <circle cx="12" cy="12" r="4" />
      <circle cx="17.2" cy="6.8" r="1" fill="currentColor" stroke="none" />
    </Icon>
  );
}

function FacebookIcon({ className }: IconProps) {
  return (
    <Icon className={className}>
      <path d="M13.5 21v-8h2.7l.5-3.3h-3.2V7.6c0-.9.3-1.6 1.7-1.6h1.6V3.1C16.5 3 15.5 3 14.5 3 12 3 10.4 4.5 10.4 7.2v2.5H7.7V13h2.7v8h3.1Z" fill="currentColor" stroke="none" />
    </Icon>
  );
}

function YouTubeIcon({ className }: IconProps) {
  return (
    <Icon className={className}>
      <rect x="2.5" y="5.5" width="19" height="13" rx="4" />
      <path d="M10 9.5v5l4.5-2.5-4.5-2.5Z" fill="currentColor" stroke="none" />
    </Icon>
  );
}

const SOCIAL_ICONS: Record<SocialNetwork, (props: IconProps) => ReactElement> = {
  instagram: InstagramIcon,
  facebook: FacebookIcon,
  youtube: YouTubeIcon,
};

/** The icon for one of the social networks in `SOCIAL_LINKS`. */
export function SocialIcon({ network, className }: IconProps & { network: SocialNetwork }) {
  const NetworkIcon = SOCIAL_ICONS[network];
  return <NetworkIcon className={className} />;
}
