import { MAIN_ID } from "./Main";

/**
 * "Skip to content": the first Tab stop on every page, hidden until it has focus, then a navy pill
 * over the top-left corner. It sits above the navbar (z-50) and the mobile menu (z-60).
 */
export function SkipLink() {
  return (
    <a
      href={`#${MAIN_ID}`}
      className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-70 focus:inline-flex focus:min-h-12 focus:items-center focus:rounded-full focus:bg-navy-950 focus:px-6 focus:font-bold focus:text-white focus:shadow-soft"
    >
      Skip to content
    </a>
  );
}
