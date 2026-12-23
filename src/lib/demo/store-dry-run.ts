import "server-only";
import type { DemoStore } from "./store";

/**
 * A preview deployment's store (docs/PLAN.md, Phase 8, D42): the form validates and checks the token, then
 * this stores nothing, and the action sends nothing; the thank-you says "Preview: nothing was sent".
 */
export const dryRunStore: DemoStore = {
  kind: "dry-run",
  submit: async () => "stored",
};
