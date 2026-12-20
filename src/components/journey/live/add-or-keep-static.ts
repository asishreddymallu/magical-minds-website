import type { gsap } from "@/lib/motion/gsap";
import { keepJourneyStatic } from "../journey-static";

/**
 * Sets up a piece of the live Journey inside its matchMedia context, which keeps the cleanup the
 * setup returns for its revert. If setting up throws, the Journey stays static (journey-static.ts)
 * and the error is reported.
 * The catch is inside the context's function: gsap.Context.add puts gsap's current context back
 * only when the function returns, so a throw out of it would leave every later tween on the page
 * recorded in the Journey's context, and reverted with it.
 */
export function addOrKeepStatic(context: gsap.Context, setup: () => (() => void) | void): void {
  context.add(() => {
    try {
      return setup();
    } catch (error) {
      keepJourneyStatic(error);
    }
  });
}
