/**
 * Checks a plain production build (no PLACEHOLDER_CONTENT) for stand-in content (docs/PLAN.md,
 * Phase 6, the trust rule: no made-up testimonials, figures or photos on the live site). It reads
 * what the build serves for the home page, and fails if any of it carries a marker that only a
 * stand-in produces. `npm run build:published` runs it right after `next build`, and the gate does too.
 *
 * Usage: node scripts/check-published-build.mjs [project folder]   (the folder holding .next; default: here)
 *
 * It reads the page and the client files, not the server bundle: the server bundle holds the code for
 * the stand-in branch whether or not it ever runs, so it would always match.
 */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";

const ROOT = process.argv[2] ?? process.cwd();
const NEXT = join(ROOT, ".next");
const HOME_DIR = join(NEXT, "server", "app");

/**
 * Text that only a stand-in produces: the badge's words and attribute, and the gallery's file path.
 * Case matters: the hero abacus has a lowercase `placeholder` prop that is nothing to do with this.
 */
const STAND_IN_MARKERS = ["PLACEHOLDER", "data-placeholder-badge", "images/gallery/"];

/** Something every real home page holds, so an empty or wrong folder cannot pass for a clean one. */
const HOME_PAGE_PROOF = 'id="journey-end"';

/** Every file under `dir` (none if it is missing) that `keep` accepts. */
function filesUnder(dir, keep = () => true) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return filesUnder(path, keep);
    return keep(path) ? [path] : [];
  });
}

function main() {
  if (!existsSync(join(NEXT, "BUILD_ID"))) {
    throw new Error(`No build in ${NEXT}. Run \`npm run build:published\` first.`);
  }
  const homeHtml = join(HOME_DIR, "index.html");
  if (!existsSync(homeHtml) || !readFileSync(homeHtml, "utf8").includes(HOME_PAGE_PROOF)) {
    throw new Error(`${relative(ROOT, homeHtml)} is missing or is not the home page: this check would prove nothing.`);
  }

  const files = [
    homeHtml,
    join(HOME_DIR, "index.rsc"),
    ...filesUnder(join(HOME_DIR, "index.segments")),
    ...filesUnder(join(NEXT, "static"), (file) => /\.(js|css|html)$/.test(file)),
  ].filter(existsSync);

  const found = files.flatMap((file) => {
    const text = readFileSync(file, "utf8");
    return STAND_IN_MARKERS.filter((marker) => text.includes(marker)).map((marker) => `${relative(ROOT, file)}: "${marker}"`);
  });
  if (found.length > 0) {
    throw new Error(
      `The production build ships stand-in content (a section is published, or was built with PLACEHOLDER_CONTENT=show):\n  ${found.join("\n  ")}`,
    );
  }
  console.log(`Production build is clean: ${files.length} files hold no stand-in content.`);
}

try {
  main();
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
