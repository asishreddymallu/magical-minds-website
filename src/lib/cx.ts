type ClassValue = string | false | null | undefined;

/** Joins class names, skipping anything falsy, so `cond && "name"` works inline. */
export function cx(...values: readonly ClassValue[]): string {
  return values.filter(Boolean).join(" ");
}
