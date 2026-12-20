import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";

const SCRIPT = join(process.cwd(), "scripts", "check-published-build.mjs");
const CLEAN_HOME = '<main><section id="hero"></section><section id="journey-end"></section></main>';

const roots: string[] = [];
afterEach(() => {
  for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true });
});

/** A folder shaped like a finished build, with the given files under .next/ (path to text). */
function buildWith(files: Record<string, string>, { buildId = true } = {}) {
  const root = mkdtempSync(join(tmpdir(), "published-build-"));
  roots.push(root);
  const all = { ...(buildId ? { BUILD_ID: "test" } : {}), ...files };
  for (const [path, text] of Object.entries(all)) {
    const target = join(root, ".next", path);
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, text);
  }
  return root;
}

const check = (root: string) => spawnSync(process.execPath, [SCRIPT, root], { encoding: "utf8" });

describe("scripts/check-published-build.mjs (the production half of the trust rule)", () => {
  it("passes a home page with no stand-in content, ignoring the server bundle that always holds the code", () => {
    const root = buildWith({
      "server/app/index.html": CLEAN_HOME,
      "server/app/index.rsc": "0:{}",
      "server/chunks/bundle.js": "const badge = 'PLACEHOLDER'; const dir = 'images/gallery/';",
      "static/chunks/app.js": "const placeholder = true;",
    });
    const result = check(root);
    expect(result.status, result.stderr).toBe(0);
    expect(result.stdout).toContain("clean");
  });

  it.each([
    ["the page", "server/app/index.html", `${CLEAN_HOME}<span data-placeholder-badge>PLACEHOLDER</span>`],
    ["the page's payload", "server/app/index.rsc", '1:"/images/gallery/placeholder-1-s.avif"'],
    ["a segment of the page", "server/app/index.segments/_tree.segment.rsc", "PLACEHOLDER"],
    ["a client script", "static/chunks/app.js", 'e.createElement("span",{"data-placeholder-badge":""})'],
    ["a stylesheet", "static/chunks/app.css", '.x{background:url("/images/gallery/a.avif")}'],
  ])("fails when %s carries a stand-in marker, and names the file", (_where, file, text) => {
    const root = buildWith({ "server/app/index.html": CLEAN_HOME, [file]: text });
    const result = check(root);
    expect(result.status).toBe(1);
    expect(result.stderr).toContain(file);
  });

  it("fails when there is no build", () => {
    const result = check(buildWith({}, { buildId: false }));
    expect(result.status).toBe(1);
    expect(result.stderr).toContain("build:published");
  });

  it("fails when the folder holds no home page, rather than passing for lack of anything to read", () => {
    const result = check(buildWith({ "server/app/index.html": "<main>another page</main>" }));
    expect(result.status).toBe(1);
    expect(result.stderr).toContain("is not the home page");
  });
});
