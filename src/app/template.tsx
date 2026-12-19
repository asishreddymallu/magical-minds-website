import { ViewTransition, type ReactNode } from "react";
import { Footer } from "@/components/layout/Footer";

/**
 * A template (unlike a layout) is remounted on every navigation, which is what makes the page's
 * <ViewTransition> enter and exit. The footer sits inside it, so it travels with the page it
 * belongs to instead of ghosting at the old page's height during the cross-fade.
 * The CSS for `page-in` and `page-out` is in globals.css and is switched off under reduced motion.
 */
export default function Template({ children }: { children: ReactNode }) {
  return (
    <ViewTransition enter="page-in" exit="page-out" default="none">
      <div className="flex min-h-svh flex-col">
        {children}
        <Footer />
      </div>
    </ViewTransition>
  );
}
