import { Button, type ButtonTone, type ButtonVariant } from "@/components/ui/Button";

interface LoginButtonProps {
  /** The student portal login page (`NEXT_PUBLIC_PORTAL_URL`, validated on the server). */
  href: string;
  tone?: ButtonTone;
  /** Primary in the navbar and menu; secondary beside a primary "Book a free demo" (JourneyEnd). */
  variant?: ButtonVariant;
  className?: string;
}

/** Login always goes to the student portal, in the same tab (DESIGN.md §8). */
export function LoginButton({ href, tone = "light", variant = "primary", className }: LoginButtonProps) {
  return (
    <Button href={href} tone={tone} variant={variant} className={className}>
      Login
    </Button>
  );
}
