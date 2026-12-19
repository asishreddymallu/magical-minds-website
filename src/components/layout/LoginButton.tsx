import { Button, type ButtonTone } from "@/components/ui/Button";

interface LoginButtonProps {
  /** The student portal login page (`NEXT_PUBLIC_PORTAL_URL`, validated on the server). */
  href: string;
  tone?: ButtonTone;
  className?: string;
}

/** Login always goes to the student portal, in the same tab (DESIGN.md §8). */
export function LoginButton({ href, tone = "light", className }: LoginButtonProps) {
  return (
    <Button href={href} tone={tone} className={className}>
      Login
    </Button>
  );
}
