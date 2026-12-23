"use server";

import { headers } from "next/headers";
import { after } from "next/server";
import { createDemoDeps, requestInfoFrom } from "@/lib/demo/deps";
import { DEMO_FORM_GATE } from "@/lib/demo/form-gate";
import type { DemoFormState } from "@/lib/demo/state";
import { handleDemoRequest } from "@/lib/demo/submit";
import { DEMO_CONFIG } from "@/lib/env/demo-env";
import { publicEnv } from "@/lib/env/public-env";

/**
 * The booking form's Server Action (docs/PLAN.md, Phase 8): `useActionState`'s action, and, without
 * JavaScript, a plain HTML post that re-renders /contact with the answer (proved on the static page in 8b).
 * Every step is in src/lib/demo/submit.ts. The previous state is not read: without JavaScript it comes
 * back from a hidden field, so it is whatever the visitor sends.
 */
export async function bookDemo(_previous: DemoFormState, formData: FormData): Promise<DemoFormState> {
  return handleDemoRequest(formData, async () =>
    createDemoDeps({
      config: DEMO_CONFIG,
      gate: DEMO_FORM_GATE,
      request: requestInfoFrom(await headers()),
      later: after,
      portalUrl: publicEnv.NEXT_PUBLIC_PORTAL_URL,
    }),
  );
}
