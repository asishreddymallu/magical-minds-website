/** A path inside this app (`/about`), as opposed to an external URL, `#hash`, `mailto:` or `tel:` link. */
export function isInternalPath(href: string): boolean {
  return href.startsWith("/") && !href.startsWith("//");
}

function stripTrailingSlash(path: string): string {
  return path.length > 1 && path.endsWith("/") ? path.slice(0, -1) : path;
}

/** Whether a nav link points at the current page or a page nested under it. */
export function isActivePath(pathname: string, href: string): boolean {
  const current = stripTrailingSlash(pathname);
  const target = stripTrailingSlash(href);
  if (target === "/") return current === "/";
  return current === target || current.startsWith(`${target}/`);
}
