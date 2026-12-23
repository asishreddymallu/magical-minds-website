import { describe, expect, it, vi } from "vitest";
import { logNotification, logSubmission, type SubmissionLine } from "./log";

const sinkOf = () => ({ info: vi.fn(), warn: vi.fn(), error: vi.fn() });

describe("logSubmission", () => {
  it.each([
    ["sent", "info"],
    ["duplicate", "info"],
    ["dry-run", "info"],
    ["honeypot", "info"],
    ["invalid", "info"],
    ["closed", "info"],
    ["check-failed", "warn"],
    ["busy", "warn"],
    ["error", "error"],
  ] as const)("writes %s at the %s level", (outcome, level) => {
    const sink = sinkOf();
    logSubmission({ outcome }, sink);
    expect(sink[level]).toHaveBeenCalledWith(JSON.stringify({ event: "demo_request", outcome }));
  });

  it("writes the flag and the reason when there are some", () => {
    const sink = sinkOf();
    logSubmission({ outcome: "error", verified: false, reason: "store-http-500" }, sink);
    expect(JSON.parse(sink.error.mock.calls[0][0])).toEqual({ event: "demo_request", outcome: "error", verified: false, reason: "store-http-500" });
  });

  it("writes only its own fields, whatever else an entry carries", () => {
    const sink = sinkOf();
    logSubmission({ outcome: "sent", verified: true, phone: "+919876543210" } as SubmissionLine, sink);
    expect(sink.info.mock.calls[0][0]).not.toContain("919876543210");
  });

  it("writes to the console by default", () => {
    const info = vi.spyOn(console, "info").mockImplementation(() => undefined);
    logSubmission({ outcome: "sent" });
    expect(info).toHaveBeenCalledOnce();
    info.mockRestore();
  });
});

describe("logNotification", () => {
  it("writes a sent email at info, and a failed one at error with its code", () => {
    const sink = sinkOf();
    logNotification("notify-sent", undefined, sink);
    logNotification("notify-failed", "notify-timeout", sink);
    expect(sink.info).toHaveBeenCalledWith(JSON.stringify({ event: "demo_notify", outcome: "notify-sent" }));
    expect(sink.error).toHaveBeenCalledWith(JSON.stringify({ event: "demo_notify", outcome: "notify-failed", reason: "notify-timeout" }));
  });

  it("writes to the console by default", () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => undefined);
    logNotification("notify-failed", "unexpected");
    expect(error).toHaveBeenCalledOnce();
    error.mockRestore();
  });
});
