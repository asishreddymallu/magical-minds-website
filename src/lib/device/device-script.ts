/**
 * The low-end mark, set on <html> before the first paint so CSS can pick a cheap visual (the hero's
 * still image instead of the 3D abacus) with no swap after hydration. Same rule as isLowEndDevice,
 * with the limits baked in from LOW_END_LIMITS; device-script.test.ts checks the two agree.
 *
 * Inlined into <head> together with LOADER_HEAD_SCRIPT (app/layout.tsx), so the site has one inline
 * script and Phase 10 needs one CSP hash.
 */
import { LOW_END_LIMITS } from "./is-low-end";

/** Set (empty) on <html> on a low-end device or with Save-Data on. Absent otherwise. */
export const LOW_END_ATTRIBUTE = "data-low-end";

export const DEVICE_HEAD_SCRIPT = `(function(){try{var n=navigator,c=n.connection,m=n.deviceMemory,h=n.hardwareConcurrency;if((c&&c.saveData)||(m!==void 0&&m<=${LOW_END_LIMITS.memoryGb})||(h!==void 0&&h<=${LOW_END_LIMITS.cpuCores}))document.documentElement.setAttribute("${LOW_END_ATTRIBUTE}","")}catch(e){}})()`;
