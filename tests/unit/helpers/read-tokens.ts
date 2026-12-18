import { readFileSync } from "node:fs";

const fromRoot = (path: string) => new URL(`../../../${path}`, import.meta.url);

export const designDoc = readFileSync(fromRoot("DESIGN.md"), "utf8");
export const globalsCss = readFileSync(fromRoot("src/app/globals.css"), "utf8");

const normalise = (value: string) => value.trim().replace(/\s+/g, " ");

/** Every `--name: value;` declaration in globals.css (first one wins). */
export function cssVariables(css: string = globalsCss): Map<string, string> {
  const variables = new Map<string, string>();
  for (const [, name, value] of css.matchAll(/--([a-z0-9-]+\*?)\s*:\s*([^;]+);/gi)) {
    if (!variables.has(name)) variables.set(name, normalise(value));
  }
  return variables;
}

/** The text of one numbered section of DESIGN.md, e.g. section(2) for "## 2. Colour". */
export function section(number: number, doc: string = designDoc): string {
  const start = doc.search(new RegExp(`^## ${number}\\.`, "m"));
  if (start === -1) throw new Error(`DESIGN.md has no section ${number}`);
  const rest = doc.slice(start + 1);
  const end = rest.search(/^## \d+\./m);
  return end === -1 ? rest : rest.slice(0, end);
}

/**
 * Rows of a markdown table whose first cell is a `code` span: [[name, value], ...].
 * The value is the second cell's first `code` span, or its plain text before any "(" note.
 */
export function codeTableRows(markdown: string): Array<[string, string]> {
  return [...markdown.matchAll(/^\|\s*`([^`]+)`\s*\|([^|]*)\|/gm)].map(([, name, cell]) => {
    const code = /`([^`]+)`/.exec(cell);
    return [name, normalise(code ? code[1] : cell.split("(")[0])];
  });
}
