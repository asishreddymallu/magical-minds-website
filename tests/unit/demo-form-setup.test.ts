/**
 * The e2e run's global setup (tests/e2e/demo-form-setup.ts) clears the local store and outbox before the
 * booking-form specs run. It names the files itself (Playwright cannot load the server-only deps.ts), so
 * this pins those names to the ones the server writes: renamed on one side only, the clean-up would
 * silently do nothing and a second run within the hour would meet "busy".
 */
import { basename, dirname, join } from "node:path";
import { describe, expect, it } from "vitest";
import { FILE_STORE_NAME, OUTBOX_NAME } from "@/lib/demo/deps";
import { OUTBOX_PATH, STORE_PATH } from "../e2e/demo-form-setup";

describe("the e2e run's clean-up", () => {
  it("clears the very files the local store and outbox write, and only inside .next", () => {
    expect(basename(STORE_PATH)).toBe(FILE_STORE_NAME);
    expect(basename(OUTBOX_PATH)).toBe(OUTBOX_NAME);
    expect(dirname(STORE_PATH)).toBe(join(process.cwd(), ".next"));
    expect(dirname(OUTBOX_PATH)).toBe(join(process.cwd(), ".next"));
  });
});
