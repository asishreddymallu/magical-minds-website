/** For screen readers only: put it inside a link that opens in a new tab, so the link's name says so. */
export function NewTabHint() {
  return <span className="sr-only"> (opens in a new tab)</span>;
}
