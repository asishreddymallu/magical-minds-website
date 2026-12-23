/**
 * Proves that no secret reaches a browser (docs/PLAN.md, Phase 8, "Secrets and environment"). The e2e build
 * (`npm run build:e2e`) is made with tests/e2e/demo-form.env, whose server-only values are stand-ins
 * ("sentinel-e2e…") and Cloudflare's test secret. This fails if any of them is in a file the site sends: the
 * client files under .next/static, and each prerendered page, its RSC payload and its segments. The Turnstile
 * site key is left out: it is meant for the page. The gate runs it right after `build:e2e`, where /contact
 * renders the booking form with those values (8c): a build without the form fails, as it proves too little.
 *
 * Usage: node scripts/check-secrets.mjs [project folder]   (the folder holding .next; default: here)
 *
 * It reads what is served, not the server bundle, and it prints the names of what it finds, never the values.
 */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { parseEnv } from "node:util";

const ROOT = process.argv[2] ?? process.cwd();
const NEXT = join(ROOT, ".next");
const APP_DIR = join(NEXT, "server", "app");
const ENV_FILE = fileURLToPath(new URL("../tests/e2e/demo-form.env", import.meta.url));

/** Meant for the page: the Turnstile site key is rendered into /contact (it is public by design). */
const PUBLIC_NAMES = new Set(["TURNSTILE_SITE_KEY"]);

/** What a build serves from .next/server/app: each page's HTML, RSC payload and segments, and the crawl files. */
const SERVED = /\.(html|rsc|body|meta)$/;

/** Characters no HTML or JSON escaping changes: a value made only of these cannot hide from a plain search. */
const PLAIN = /^[\w.:/@-]+$/;

/** The booking form's slot on /contact, open (src/components/pages/contact/DemoSlot.tsx). */
const FORM_SLOT = 'data-demo-slot="form"';

/** Every file under `dir` (none if it is missing) that `keep` accepts. */
function filesUnder(dir, keep = () => true) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return filesUnder(path, keep);
    return keep(path) ? [path] : [];
  });
}

/** Each secret's name and the texts that would give it away: its value, and a URL's host on its own. */
function secrets() {
  const env = parseEnv(readFileSync(ENV_FILE, "utf8"));
  const names = Object.keys(env).filter((name) => !PUBLIC_NAMES.has(name));
  if (names.length === 0) throw new Error(`${ENV_FILE} sets no secret: this check would prove nothing.`);
  return names.map((name) => {
    const value = env[name];
    if (!PLAIN.test(value)) throw new Error(`${name} in ${ENV_FILE} holds a character escaping could change: keep it to letters, digits and _ . : / @ -`);
    const needles = value.startsWith("https://") ? [value, new URL(value).host] : [value];
    return { name, needles };
  });
}

/** The files the site sends, after checking that this is a finished build with something to read, and the form in it. */
function servedFiles() {
  if (!existsSync(join(NEXT, "BUILD_ID"))) throw new Error(`No build in ${NEXT}. Run \`npm run build:e2e\` first.`);
  const clientFiles = filesUnder(join(NEXT, "static"));
  const pages = filesUnder(APP_DIR, (file) => SERVED.test(file));
  if (clientFiles.length === 0 || !existsSync(join(APP_DIR, "contact.html"))) {
    throw new Error(`${relative(ROOT, NEXT)} has no client files or no /contact page: this check would prove nothing.`);
  }
  if (!readFileSync(join(APP_DIR, "contact.html"), "utf8").includes(FORM_SLOT)) {
    throw new Error("/contact does not show the booking form in this build, so no page rendered with these values: build it with `npm run build:e2e`.");
  }
  return [...clientFiles, ...pages];
}

function main() {
  const files = servedFiles();
  const found = secrets();
  const leaks = files.flatMap((file) => {
    const text = readFileSync(file, "latin1");
    return found.filter(({ needles }) => needles.some((needle) => text.includes(needle))).map(({ name }) => `${relative(ROOT, file)}: ${name}`);
  });
  if (leaks.length > 0) throw new Error(`A server-only value reaches the browser (docs/PLAN.md, Phase 8):\n  ${leaks.join("\n  ")}`);
  console.log(`No secret in what the site serves: ${files.length} files hold none of ${found.map(({ name }) => name).join(", ")}.`);
}

try {
  main();
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
