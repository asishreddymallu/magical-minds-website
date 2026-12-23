import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { parseEnv } from "node:util";
import { afterEach, describe, expect, it } from "vitest";
import { DEMO_ENV_NAMES, parseDemoEnv, TURNSTILE_TEST_SECRET_KEYS, TURNSTILE_TEST_SITE_KEYS } from "@/lib/env/parse-demo-env";

const SCRIPT = join(process.cwd(), "scripts", "check-secrets.mjs");
const E2E_ENV = parseEnv(readFileSync(join(process.cwd(), "tests", "e2e", "demo-form.env"), "utf8")) as Record<string, string>;
const SECRET_NAMES = DEMO_ENV_NAMES.filter((name) => name !== "TURNSTILE_SITE_KEY");

/** A finished e2e build: the /contact page with the site key on it, a client file and a page's payload. */
const CLEAN_FILES: Record<string, string> = {
  BUILD_ID: "test",
  "server/app/contact.html": `<main data-page="contact"><div data-demo-slot="form" data-sitekey="${E2E_ENV.TURNSTILE_SITE_KEY}"></div></main>`,
  "server/app/contact.rsc": `1:{"siteKey":"${E2E_ENV.TURNSTILE_SITE_KEY}"}`,
  "static/chunks/app.js": "const form = true;",
};

const roots: string[] = [];
afterEach(() => {
  for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true });
});

function buildWith(files: Record<string, string>) {
  const root = mkdtempSync(join(tmpdir(), "secrets-build-"));
  roots.push(root);
  for (const [path, text] of Object.entries(files)) {
    const target = join(root, ".next", path);
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, text);
  }
  return root;
}

const check = (root: string) => spawnSync(process.execPath, [SCRIPT, root], { encoding: "utf8" });
const cleanWith = (files: Record<string, string> = {}) => buildWith({ ...CLEAN_FILES, ...files });

describe("scripts/check-secrets.mjs (no secret reaches a browser)", () => {
  it("passes a build whose pages hold only the site key, ignoring the server bundle", () => {
    const serverBundle = SECRET_NAMES.map((name) => `process.env.${name} ?? "${E2E_ENV[name]}"`).join(";");
    const result = check(cleanWith({ "server/chunks/action.js": serverBundle, "server/app/contact/page.js": serverBundle }));

    expect(result.status, result.stderr).toBe(0);
    expect(result.stdout).toContain("No secret in what the site serves");
    expect(result.stdout).toContain([...SECRET_NAMES].sort().join(", "));
  });

  it("fails when /contact has no form (8c), since then no page rendered with the values", () => {
    const result = check(cleanWith({ "server/app/contact.html": '<main data-page="contact"><div data-demo-slot="fallback"></div></main>' }));

    expect(result.status).toBe(1);
    expect(result.stderr).toContain("does not show the booking form");
    expect(result.stdout).not.toContain("No secret in what the site serves");
  });

  it.each(
    SECRET_NAMES.flatMap((name) => [
      [name, "static/chunks/app.js", `const x = "${E2E_ENV[name]}";`],
      [name, "server/app/contact.html", `<main data-page="contact"><div data-demo-slot="form" data-x="${E2E_ENV[name]}"></div></main>`],
    ]),
  )("fails when %s is in %s, naming both and printing no value", (name, file, text) => {
    const result = check(cleanWith({ [file]: text }));

    expect(result.status).toBe(1);
    expect(result.stderr).toContain(`.next/${file}: ${name}`);
    expect(result.stderr).not.toContain(E2E_ENV[name]);
  });

  it.each([
    ["a page's payload", "server/app/index.rsc"],
    ["a segment", "server/app/contact.segments/_tree.segment.rsc"],
    ["a crawl file", "server/app/sitemap.xml.body"],
    ["a page's recorded headers", "server/app/contact.meta"],
    ["a stylesheet", "static/css/app.css"],
  ])("reads %s too", (_what, file) => {
    expect(check(cleanWith({ [file]: E2E_ENV.DEMO_SUBMIT_SECRET })).status).toBe(1);
  });

  it("fails on the database's host on its own", () => {
    const result = check(cleanWith({ "static/chunks/app.js": `fetch("//${new URL(E2E_ENV.SUPABASE_URL).host}/rest")` }));

    expect(result.status).toBe(1);
    expect(result.stderr).toContain("SUPABASE_URL");
  });

  it("fails without a build, or with nothing to read, rather than passing", () => {
    const noBuild = check(buildWith({ "static/chunks/app.js": "x" }));
    expect(noBuild.status).toBe(1);
    expect(noBuild.stderr).toContain("build:e2e");

    const noClientFiles = check(buildWith({ BUILD_ID: "test", "server/app/contact.html": "<main></main>" }));
    expect(noClientFiles.status).toBe(1);
    expect(noClientFiles.stderr).toContain("would prove nothing");

    const noContact = check(buildWith({ BUILD_ID: "test", "static/chunks/app.js": "x" }));
    expect(noContact.status).toBe(1);
    expect(noContact.stderr).toContain("would prove nothing");
  });
});

describe("tests/e2e/demo-form.env (the e2e build's settings)", () => {
  it("sets every one of the form's variables, and nothing else", () => {
    expect(Object.keys(E2E_ENV).sort()).toEqual([...DEMO_ENV_NAMES].sort());
  });

  it("opens the form on a local build, with Cloudflare's test keys", () => {
    const config = parseDemoEnv(E2E_ENV, "local");

    expect(config?.turnstile).toEqual({ siteKey: E2E_ENV.TURNSTILE_SITE_KEY, secretKey: E2E_ENV.TURNSTILE_SECRET_KEY, testKeys: true });
    expect(TURNSTILE_TEST_SITE_KEYS).toContain(E2E_ENV.TURNSTILE_SITE_KEY);
    expect(TURNSTILE_TEST_SECRET_KEYS).toContain(E2E_ENV.TURNSTILE_SECRET_KEY);
    expect(config?.supabase).not.toBeNull();
    expect(config?.email).not.toBeNull();
  });

  it("is refused on Production: the test keys and every stand-in", () => {
    const run = () => parseDemoEnv(E2E_ENV, "production");

    expect(run).toThrow(/test keys pass every visitor/);
    for (const name of SECRET_NAMES.filter((name) => name !== "TURNSTILE_SECRET_KEY")) {
      expect(run).toThrow(new RegExp(`${name}: is the e2e build's stand-in value`));
    }
  });

  it("marks each stand-in with the word the production scan looks for", () => {
    for (const name of SECRET_NAMES.filter((name) => name !== "TURNSTILE_SECRET_KEY")) expect(E2E_ENV[name], name).toContain("sentinel-e2e");
  });
});
