/**
 * The marks that make the loader a first-visit-only thing, and the inline script that sets them.
 *
 * The script runs in <head> before the first paint (node_modules/next/dist/docs/app/guides/
 * preventing-flash-before-hydration.md). A returning visitor's <html> never gets the mark, and the
 * CSS in globals.css only shows the overlay when it is there, so there is no flash.
 *
 * Why the script also sets the sessionStorage flag, instead of the loader doing it when it finishes:
 * a visitor whose JavaScript breaks still sees the loader at most once per session.
 *
 * The loader shows on the home page only (docs/PLAN.md, Phase 7, D29): inner pages are where search and
 * shared links land, and the reader came for the page. A session that starts on an inner page has had its
 * first visit all the same, so the flag is set there too, and the home page never shows the loader later.
 */

/** sessionStorage key: present once this browsing session has had its first visit. */
export const FIRST_VISIT_STORAGE_KEY = "mm-first-visit-seen";

/** Set on <html> by the inline script. Its value is `performance.now()`, in ms, when the loader started. */
export const FIRST_VISIT_ATTRIBUTE = "data-first-visit";

/** Set on <html> by the loader as it leaves: "exiting", then "done". Absent while it is still counting. */
export const LOADER_STATE_ATTRIBUTE = "data-loader";

/** The only page that shows the loader (D29). */
export const LOADER_PATH = "/";

/**
 * If storage is unavailable or full, nothing is marked and the loader is skipped: without a saved
 * flag it would otherwise show on every full page load.
 */
export const LOADER_HEAD_SCRIPT = `(function(){try{var s=window.sessionStorage;if(s.getItem("${FIRST_VISIT_STORAGE_KEY}"))return;s.setItem("${FIRST_VISIT_STORAGE_KEY}","1");if(location.pathname!=="${LOADER_PATH}")return;document.documentElement.setAttribute("${FIRST_VISIT_ATTRIBUTE}",String(Math.round(performance.now())))}catch(e){}})()`;
