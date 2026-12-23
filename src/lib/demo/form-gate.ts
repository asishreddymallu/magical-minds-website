import "server-only";
import { PRIVACY } from "@/content/legal";
import { modeOf } from "@/lib/content/site-content";
import { DEMO_CONFIG } from "@/lib/env/demo-env";
import { demoFormGate, type DemoFormGate } from "./form-state";

/**
 * The booking form's gate (form-state.ts): open, with the Turnstile site key the page renders, or closed
 * and why. /privacy is served when it is published, or when placeholders are shown.
 *
 * It is worked out where this module loads: at build time for the static page, and again at run time
 * for the Server Action. On Vercel both read the same environment variables. A local `next start` must
 * be given the build's settings and PLACEHOLDER_CONTENT too, or the page shows the form while the
 * action answers "closed".
 */
export const DEMO_FORM_GATE: DemoFormGate = demoFormGate(modeOf(PRIVACY.published, PRIVACY.sections) !== "hidden", DEMO_CONFIG);
