/** Whether a fetch failed because its `AbortSignal.timeout(…)` ran out, rather than the network. */
export function isTimeout(error: unknown): boolean {
  return error instanceof Error && (error.name === "TimeoutError" || error.name === "AbortError");
}
