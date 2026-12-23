import { describe, expect, it } from "vitest";
import { isTimeout } from "./fetch-errors";
import { isStoreOutcome, StoreError, type DemoRequestRecord } from "./store";
import { dryRunStore } from "./store-dry-run";

describe("StoreError", () => {
  it("carries a code, and its message is only that code", () => {
    const error = new StoreError("store-http-503");
    expect(error).toBeInstanceOf(Error);
    expect(error.name).toBe("StoreError");
    expect(error.code).toBe("store-http-503");
    expect(error.message).toBe("store-http-503");
  });
});

describe("isStoreOutcome", () => {
  it.each(["stored", "duplicate", "busy"])("knows %s", (outcome) => {
    expect(isStoreOutcome(outcome)).toBe(true);
  });

  it.each(["ok", "", null, undefined, 1, { outcome: "stored" }])("refuses %j", (value) => {
    expect(isStoreOutcome(value)).toBe(false);
  });
});

describe("dryRunStore (D42)", () => {
  it("answers stored and keeps nothing", async () => {
    const record = { phone: "+919876543210" } as DemoRequestRecord;
    expect(dryRunStore.kind).toBe("dry-run");
    expect(await dryRunStore.submit(record)).toBe("stored");
  });
});

describe("isTimeout", () => {
  it("knows a timed-out or aborted fetch", () => {
    expect(isTimeout(new DOMException("timed out", "TimeoutError"))).toBe(true);
    expect(isTimeout(new DOMException("aborted", "AbortError"))).toBe(true);
  });

  it("tells them from other failures", () => {
    expect(isTimeout(new TypeError("fetch failed"))).toBe(false);
    expect(isTimeout("TimeoutError")).toBe(false);
  });
});
