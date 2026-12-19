import type { ComponentPropsWithoutRef } from "react";

/** The id the skip link jumps to. */
export const MAIN_ID = "main";

/**
 * The page's one <main>. Every page and the 404 render their content inside it, so the skip link
 * always has a target. tabIndex -1 lets the skip link move focus here without adding a Tab stop.
 */
export function Main(props: ComponentPropsWithoutRef<"main">) {
  return <main {...props} id={MAIN_ID} tabIndex={-1} />;
}
