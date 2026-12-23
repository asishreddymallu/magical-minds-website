/**
 * The name the thank-you and the notification greet the parent by (docs/PLAN.md, Phase 8, D38, D45):
 * the first word of the name that is not an initial or a title, so "K. Latha" and "Smt. Latha" both
 * give "Latha". A name made only of those is used whole.
 */

/** Longest first name shown, in characters. */
const FIRST_NAME_MAX = 30;

/** Titles people write before a name, with or without a full stop. */
const TITLES = new Set(["mr", "mrs", "ms", "miss", "dr", "smt", "shri", "sri", "sree", "shrimati", "kumari"]);

/** Letters and the marks that belong to them (Indian scripts write vowels as marks). */
const LETTERS = /[\p{L}\p{M}]/gu;

function isGivenName(word: string): boolean {
  const letters = word.match(LETTERS) ?? [];
  return !word.endsWith(".") && letters.length >= 2 && !TITLES.has(word.toLowerCase());
}

/** @param parentName a name the schema has accepted (src/lib/demo/schema.ts): trimmed, single spaces. */
export function firstNameOf(parentName: string): string {
  const given = parentName.split(" ").find(isGivenName) ?? parentName;
  return [...given].slice(0, FIRST_NAME_MAX).join("");
}
