import type { DemoFormErrors } from "./fields";

/**
 * What the booking form's action answers (docs/PLAN.md, Phase 8, "The Server Action", step 9): `useActionState`'s
 * state, and without JavaScript the state the re-rendered page draws. Small, and never a database row:
 * the values the parent typed (so a re-rendered form keeps them), each field's error code, or the
 * first name the thank-you greets. The honeypot is never echoed back.
 */
export interface DemoFormValues {
  name: string;
  phone: string;
  age: string;
  time: string;
  consent: boolean;
}

export type DemoFormState =
  | { status: "idle" }
  | { status: "invalid"; errors: DemoFormErrors; values: DemoFormValues }
  | { status: "check-failed"; values: DemoFormValues }
  | { status: "try-again"; values: DemoFormValues }
  | { status: "closed" }
  | { status: "sent"; firstName: string; dryRun: boolean };

/** The booking form's Server Action (src/app/(pages)/contact/actions.ts), as `useActionState` calls it. */
export type DemoAction = (previous: DemoFormState, formData: FormData) => Promise<DemoFormState>;

export const INITIAL_DEMO_FORM_STATE: DemoFormState = { status: "idle" };

export const EMPTY_DEMO_FORM_VALUES: DemoFormValues = { name: "", phone: "", age: "", time: "", consent: false };
