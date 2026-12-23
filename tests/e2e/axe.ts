import { readFileSync } from "node:fs";
import path from "node:path";
import type { Page } from "@playwright/test";

/**
 * axe-core (accessibility rules) run inside the page under test. The suite runs from the project
 * root, so the package is read from there; its source is injected once per page.
 */
const AXE_SOURCE = readFileSync(path.join(process.cwd(), "node_modules/axe-core/axe.min.js"), "utf8");

/** The WCAG levels checked: A and AA of 2.0, 2.1 and 2.2 (DESIGN.md §2 and §6 set the rules). */
const WCAG_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

interface AxeNode {
  target: unknown[];
  html: string;
}

interface AxeResult {
  id: string;
  impact: string | null;
  help: string;
  nodes: AxeNode[];
}

export interface AxeFinding {
  rule: string;
  impact: string;
  help: string;
  /** Where it was found, trimmed for a failure message. */
  nodes: string[];
}

/**
 * Serious and critical findings of axe inside `selectors` (the whole page when none), as short
 * descriptions; an empty list is a pass. Colour contrast is read as the elements are drawn now, so
 * call it once the page has settled.
 */
export async function seriousAxeFindings(page: Page, selectors: readonly string[] = []): Promise<AxeFinding[]> {
  // The floating actions fade in on a spring, and a page without a call to action at its top (the legal
  // pages) shows them from the start: axe would read the colours of a half-faded button.
  await page.waitForFunction(() => [...document.querySelectorAll("[data-floating-actions]")].every((bar) => getComputedStyle(bar).opacity === "1"));
  await page.addScriptTag({ content: AXE_SOURCE });
  const violations = await page.evaluate(
    async ({ include, tags }) => {
      const axe = (window as unknown as { axe: { run: (context: unknown, options: unknown) => Promise<{ violations: AxeResult[] }> } }).axe;
      const context = include.length > 0 ? { include: include.map((selector) => [selector]) } : document;
      return (await axe.run(context, { runOnly: { type: "tag", values: tags } })).violations;
    },
    { include: [...selectors], tags: WCAG_TAGS },
  );
  return violations
    .filter((violation) => violation.impact === "serious" || violation.impact === "critical")
    .map((violation) => ({
      rule: violation.id,
      impact: violation.impact ?? "",
      help: violation.help,
      nodes: violation.nodes.slice(0, 4).map((node) => `${node.target.join(" ")}: ${node.html.slice(0, 100)}`),
    }));
}
