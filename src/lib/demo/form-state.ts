import type { DemoConfig } from "@/lib/env/parse-demo-env";

/**
 * Whether the booking form is open (docs/PLAN.md, Phase 8, "Launch gating"): only while /privacy is served
 * in this build (published, or a build that shows placeholders) and the form's settings are complete for
 * this deployment. Production gets there with real keys, the portal's database and the notification;
 * a preview with the dry-run store (D42); the e2e build with the file store. Read when the page is built,
 * and again by the action, so a closed form never stores anything.
 */
export type DemoFormGate =
  | { open: true; siteKey: string }
  | { open: false; reason: "not-configured" | "privacy-not-published" };

export function demoFormGate(privacyServed: boolean, config: DemoConfig | null): DemoFormGate {
  if (config === null) return { open: false, reason: "not-configured" };
  if (!privacyServed) return { open: false, reason: "privacy-not-published" };
  return { open: true, siteKey: config.turnstile.siteKey };
}
