import { rm } from "node:fs/promises";
import path from "node:path";

/**
 * Playwright's global setup (playwright.config.ts): empties the booking form's file store and outbox before
 * each run. A local build keeps every request it stores in `.next` (src/lib/demo/deps.ts), and the store
 * refuses more than 30 an hour (5 unverified) and any phone it has had in the last day, so a second run
 * within the hour would find the store "busy". Only local test data lives there: a local build never
 * talks to the portal's database or to the email service.
 */

/** Where a local build keeps its requests and its outbox: src/lib/demo/deps.ts (server-only, so named again here). */
export const STORE_PATH = path.join(process.cwd(), ".next", "demo-requests.local.jsonl");
export const OUTBOX_PATH = path.join(process.cwd(), ".next", "demo-outbox.local.jsonl");

export default async function clearDemoFiles(): Promise<void> {
  await Promise.all([rm(STORE_PATH, { force: true }), rm(OUTBOX_PATH, { force: true })]);
}
