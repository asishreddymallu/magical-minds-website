import { afterEach, describe, expect, it, vi } from "vitest";
import { CONSENT_VERSIONS } from "./consent";
import type { LogSink } from "./log";
import { NotifyError, type NoticeEmail, type Notifier } from "./notify";
import { DEMO_FIELDS } from "./schema";
import { StoreError, type DemoStore, type StoreKind, type StoreOutcome } from "./store";
import { FIELD_CAPS, handleDemoRequest, readField, type DemoRequestDeps } from "./submit";
import type { TurnstileVerdict } from "./turnstile";

/** Values that must never reach a log: each is distinctive, so a leak cannot hide. */
const NAME = "Zyxwvut Qrstuvo";
const PHONE = "98765 43210";
const TOKEN = "tok-Turnstile-Q7Z9-secret";
const HONEYPOT = "honeypot-Bot-Text-1234";
const FILLED = { name: NAME, phone: PHONE, age: "11-12", time: "morning", consent: "yes" };

function form(fields: Record<string, string | Blob>): FormData {
  const data = new FormData();
  for (const [name, value] of Object.entries(fields)) data.append(name, value);
  return data;
}

interface Fakes {
  verdict?: TurnstileVerdict;
  outcome?: StoreOutcome | Error;
  kind?: StoreKind;
  notifier?: ((email: NoticeEmail) => Promise<void>) | null;
}

function fakeDeps({ verdict = { result: "pass" }, outcome = "stored", kind = "file", notifier }: Fakes = {}) {
  const tasks: Array<() => Promise<void>> = [];
  const verifyToken = vi.fn(async () => verdict);
  const submit = vi.fn<DemoStore["submit"]>(async () => {
    if (outcome instanceof Error) throw outcome;
    return outcome;
  });
  const store: DemoStore = { kind, submit };
  const sendEmail = vi.fn<Notifier>(async () => undefined);
  const deps: DemoRequestDeps = {
    verifyToken,
    store,
    notifier: notifier === undefined ? sendEmail : notifier,
    later: (task) => tasks.push(task),
    consent: CONSENT_VERSIONS,
    portalUrl: "https://portal.example.com/login",
  };
  return { deps, tasks, verifyToken, submit, sendEmail };
}

const sinkOf = () => ({ info: vi.fn(), warn: vi.fn(), error: vi.fn() }) satisfies LogSink;
const linesOf = (sink: ReturnType<typeof sinkOf>) =>
  [...sink.info.mock.calls, ...sink.warn.mock.calls, ...sink.error.mock.calls].map(([line]) => JSON.parse(line as string));

describe("handleDemoRequest", () => {
  it("stores a checked request, answers sent, and sends the email after the response", async () => {
    const { deps, tasks, verifyToken, submit, sendEmail } = fakeDeps();
    const sink = sinkOf();

    const state = await handleDemoRequest(form({ ...FILLED, "cf-turnstile-response": TOKEN }), async () => deps, sink);

    expect(state).toEqual({ status: "sent", firstName: "Zyxwvut", dryRun: false });
    expect(verifyToken).toHaveBeenCalledWith(TOKEN);
    expect(submit).toHaveBeenCalledWith({
      parentName: NAME,
      phone: "+919876543210",
      childAgeBand: "11-12",
      bestTime: "morning",
      privacyVersion: CONSENT_VERSIONS.privacy,
      consentVersion: CONSENT_VERSIONS.consent,
      verified: true,
    });
    expect(sendEmail).not.toHaveBeenCalled();
    expect(tasks).toHaveLength(1);
    await tasks[0]();
    const [email] = sendEmail.mock.calls[0];
    expect(email.subject).toBe("New demo request");
    expect(email.text).toContain("Zyxwvut");
    expect(email.text).not.toMatch(/9876543210|98765/);
    expect(email.text).not.toContain("Not spam-checked");
    expect(linesOf(sink)).toEqual([
      { event: "demo_request", outcome: "sent", verified: true },
      { event: "demo_notify", outcome: "notify-sent" },
    ]);
  });

  it("stores a request without a token (no JavaScript) as unverified, and the email says so (D39)", async () => {
    const { deps, tasks, verifyToken, submit, sendEmail } = fakeDeps();
    const sink = sinkOf();

    expect(await handleDemoRequest(form({ ...FILLED, "cf-turnstile-response": "  " }), async () => deps, sink)).toEqual({ status: "sent", firstName: "Zyxwvut", dryRun: false });

    expect(verifyToken).not.toHaveBeenCalled();
    expect(submit.mock.calls[0][0].verified).toBe(false);
    await tasks[0]();
    expect(sendEmail.mock.calls[0][0].text).toContain("Not spam-checked");
    expect(linesOf(sink)[0]).toEqual({ event: "demo_request", outcome: "sent", verified: false });
  });

  it("answers a filled honeypot as if sent, and stores and checks nothing", async () => {
    const { deps, verifyToken, submit, tasks } = fakeDeps();
    const sink = sinkOf();

    const state = await handleDemoRequest(form({ ...FILLED, [DEMO_FIELDS.honeypot]: HONEYPOT, "cf-turnstile-response": TOKEN }), async () => deps, sink);

    expect(state).toEqual({ status: "sent", firstName: "Zyxwvut", dryRun: false });
    expect(JSON.stringify(state)).not.toContain(HONEYPOT);
    expect(verifyToken).not.toHaveBeenCalled();
    expect(submit).not.toHaveBeenCalled();
    expect(tasks).toHaveLength(0);
    expect(linesOf(sink)).toEqual([{ event: "demo_request", outcome: "honeypot" }]);
  });

  it("greets no one when a bot fills the honeypot and a name that is not one", async () => {
    const { deps } = fakeDeps();
    expect(await handleDemoRequest(form({ [DEMO_FIELDS.honeypot]: HONEYPOT, name: "http://spam" }), async () => deps, sinkOf())).toEqual({ status: "sent", firstName: "", dryRun: false });
  });

  it("answers invalid with each field's code and the values as typed, checking and storing nothing", async () => {
    const { deps, verifyToken, submit } = fakeDeps();
    const sink = sinkOf();

    const state = await handleDemoRequest(form({ name: "A", phone: "12345", age: "", time: "", consent: "", "cf-turnstile-response": TOKEN }), async () => deps, sink);

    expect(state).toEqual({
      status: "invalid",
      errors: { name: "too-short", phone: "not-indian-mobile", age: "missing", consent: "missing" },
      values: { name: "A", phone: "12345", age: "", time: "", consent: false },
    });
    expect(verifyToken).not.toHaveBeenCalled();
    expect(submit).not.toHaveBeenCalled();
    expect(linesOf(sink)).toEqual([{ event: "demo_request", outcome: "invalid" }]);
  });

  it("counts a file sent in place of text as empty", async () => {
    const { deps } = fakeDeps();
    const state = await handleDemoRequest(form({ ...FILLED, name: new Blob(["Asha"]) }), async () => deps, sinkOf());
    expect(state).toMatchObject({ status: "invalid", errors: { name: "missing" }, values: { name: "" } });
  });

  it("cuts each field to its length before reading it", async () => {
    const { deps, verifyToken } = fakeDeps();
    const long = await handleDemoRequest(form({ ...FILLED, name: "a".repeat(500) }), async () => deps, sinkOf());
    expect(long.status === "invalid" && long.values.name).toHaveLength(FIELD_CAPS.name);

    await handleDemoRequest(form({ ...FILLED, "cf-turnstile-response": "t".repeat(5000) }), async () => deps, sinkOf());
    expect(verifyToken).toHaveBeenCalledWith("t".repeat(FIELD_CAPS.token));
  });

  it.each([
    [{ result: "fail", reason: "rejected" }, "rejected"],
    [{ result: "fail", reason: "expired" }, "expired"],
  ] as const)("answers check-failed, keeping the values, when Turnstile refuses (%j)", async (verdict, reason) => {
    const { deps, submit } = fakeDeps({ verdict });
    const sink = sinkOf();
    const state = await handleDemoRequest(form({ ...FILLED, "cf-turnstile-response": TOKEN }), async () => deps, sink);
    expect(state).toEqual({ status: "check-failed", values: { ...FILLED, consent: true } });
    expect(submit).not.toHaveBeenCalled();
    expect(linesOf(sink)).toEqual([{ event: "demo_request", outcome: "check-failed", reason }]);
  });

  it("fails closed when Cloudflare cannot answer: try again, nothing stored", async () => {
    const { deps, submit } = fakeDeps({ verdict: { result: "unavailable", reason: "timeout" } });
    const sink = sinkOf();
    expect(await handleDemoRequest(form({ ...FILLED, "cf-turnstile-response": TOKEN }), async () => deps, sink)).toEqual({ status: "try-again", values: { ...FILLED, consent: true } });
    expect(submit).not.toHaveBeenCalled();
    expect(linesOf(sink)).toEqual([{ event: "demo_request", outcome: "error", reason: "timeout" }]);
  });

  it("answers sent for a duplicate, without a second email (D40)", async () => {
    const { deps, tasks } = fakeDeps({ outcome: "duplicate" });
    const sink = sinkOf();
    expect(await handleDemoRequest(form(FILLED), async () => deps, sink)).toEqual({ status: "sent", firstName: "Zyxwvut", dryRun: false });
    expect(tasks).toHaveLength(0);
    expect(linesOf(sink)).toEqual([{ event: "demo_request", outcome: "duplicate", verified: false }]);
  });

  it("answers try again when the database is busy (D40)", async () => {
    const { deps, tasks } = fakeDeps({ outcome: "busy" });
    const sink = sinkOf();
    expect(await handleDemoRequest(form(FILLED), async () => deps, sink)).toEqual({ status: "try-again", values: { ...FILLED, consent: true } });
    expect(tasks).toHaveLength(0);
    expect(linesOf(sink)).toEqual([{ event: "demo_request", outcome: "busy", verified: false }]);
  });

  it("answers try again when the store fails, logging only its code", async () => {
    const { deps, tasks } = fakeDeps({ outcome: new StoreError("store-http-401") });
    const sink = sinkOf();
    expect(await handleDemoRequest(form(FILLED), async () => deps, sink)).toMatchObject({ status: "try-again" });
    expect(tasks).toHaveLength(0);
    expect(linesOf(sink)).toEqual([{ event: "demo_request", outcome: "error", verified: false, reason: "store-http-401" }]);
  });

  it("logs any other store failure as unexpected, without its message", async () => {
    const { deps } = fakeDeps({ outcome: new Error(`insert failed for ${PHONE}`) });
    const sink = sinkOf();
    await handleDemoRequest(form(FILLED), async () => deps, sink);
    expect(linesOf(sink)).toEqual([{ event: "demo_request", outcome: "error", verified: false, reason: "unexpected" }]);
  });

  it("marks a preview's dry run, and sends nothing (D42)", async () => {
    const { deps, tasks } = fakeDeps({ kind: "dry-run" });
    const sink = sinkOf();
    expect(await handleDemoRequest(form(FILLED), async () => deps, sink)).toEqual({ status: "sent", firstName: "Zyxwvut", dryRun: true });
    expect(tasks).toHaveLength(0);
    expect(linesOf(sink)).toEqual([{ event: "demo_request", outcome: "dry-run", verified: false }]);
  });

  it("stores without an email where there is no notifier", async () => {
    const { deps, tasks } = fakeDeps({ notifier: null });
    expect(await handleDemoRequest(form(FILLED), async () => deps, sinkOf())).toMatchObject({ status: "sent" });
    expect(tasks).toHaveLength(0);
  });

  it("keeps the request when the email fails, and logs the failure's code", async () => {
    const failing = fakeDeps({ notifier: async () => Promise.reject(new NotifyError("notify-http-403")) });
    const sink = sinkOf();
    expect(await handleDemoRequest(form(FILLED), async () => failing.deps, sink)).toMatchObject({ status: "sent" });
    await failing.tasks[0]();
    expect(linesOf(sink)[1]).toEqual({ event: "demo_notify", outcome: "notify-failed", reason: "notify-http-403" });

    const throwing = fakeDeps({ notifier: async () => Promise.reject(new Error(`bad address for ${NAME}`)) });
    const other = sinkOf();
    await handleDemoRequest(form(FILLED), async () => throwing.deps, other);
    await throwing.tasks[0]();
    expect(linesOf(other)[1]).toEqual({ event: "demo_notify", outcome: "notify-failed", reason: "unexpected" });
  });

  it("answers closed, storing nothing, while the form is closed", async () => {
    const sink = sinkOf();
    expect(await handleDemoRequest(form(FILLED), async () => null, sink)).toEqual({ status: "closed" });
    expect(linesOf(sink)).toEqual([{ event: "demo_request", outcome: "closed" }]);
  });

  it("answers try again, keeping the values, when anything throws", async () => {
    const sink = sinkOf();
    const state = await handleDemoRequest(
      form(FILLED),
      async () => {
        throw new Error(`settings broke near ${PHONE}`);
      },
      sink,
    );
    expect(state).toEqual({ status: "try-again", values: { ...FILLED, consent: true } });
    expect(linesOf(sink)).toEqual([{ event: "demo_request", outcome: "error", reason: "unexpected" }]);
  });

  it("refuses a call that does not send form data", async () => {
    const sink = sinkOf();
    expect(await handleDemoRequest({ name: NAME }, async () => fakeDeps().deps, sink)).toEqual({
      status: "try-again",
      values: { name: "", phone: "", age: "", time: "", consent: false },
    });
    expect(linesOf(sink)).toEqual([{ event: "demo_request", outcome: "invalid", reason: "not-form-data" }]);
  });

  it("logs to the console by default", async () => {
    const info = vi.spyOn(console, "info").mockImplementation(() => undefined);
    await handleDemoRequest(form(FILLED), async () => null);
    expect(info).toHaveBeenCalledWith(JSON.stringify({ event: "demo_request", outcome: "closed" }));
  });
});

describe("nothing personal in any log line (docs/PLAN.md, Phase 8, the HIGH risk)", () => {
  const consoleMethods = ["log", "info", "warn", "error", "debug", "trace"] as const;

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("writes no name, phone number, token or failure message, on any path", async () => {
    const spies = consoleMethods.map((method) => vi.spyOn(console, method).mockImplementation(() => undefined));
    const leaking = new Error(`failed: ${NAME} ${PHONE} +919876543210 ${TOKEN}`);
    const submitted = { ...FILLED, "cf-turnstile-response": TOKEN };
    const paths: Array<[Record<string, string>, Fakes | null]> = [
      [submitted, {}],
      [FILLED, {}],
      [{ ...submitted, [DEMO_FIELDS.honeypot]: HONEYPOT }, {}],
      [{ ...submitted, phone: "12345" }, {}],
      [submitted, { verdict: { result: "fail", reason: "rejected" } }],
      [submitted, { verdict: { result: "unavailable", reason: "network" } }],
      [submitted, { outcome: "duplicate" }],
      [submitted, { outcome: "busy" }],
      [submitted, { outcome: new StoreError("store-timeout") }],
      [submitted, { outcome: leaking }],
      [submitted, { kind: "dry-run" }],
      [submitted, { notifier: async () => Promise.reject(leaking) }],
      [submitted, null],
    ];

    for (const [fields, fakes] of paths) {
      const built = fakes === null ? null : fakeDeps(fakes);
      await handleDemoRequest(form(fields), async () => built?.deps ?? null);
      for (const task of built?.tasks ?? []) await task();
    }
    await handleDemoRequest(form(submitted), async () => Promise.reject(leaking));

    const lines = spies.flatMap((spy) => spy.mock.calls.map((args) => args.map(String).join(" ")));
    expect(lines.length).toBeGreaterThanOrEqual(paths.length);
    const personal = [NAME, "Zyxwvut", "Qrstuvo", PHONE, "9876543210", "+919876543210", TOKEN, HONEYPOT, "11-12", "morning"];
    for (const line of lines) {
      for (const value of personal) expect(line, `a log line holds ${value}`).not.toContain(value);
      expect(Object.keys(JSON.parse(line)).every((key) => ["event", "outcome", "verified", "reason"].includes(key))).toBe(true);
    }
  });
});

describe("readField", () => {
  it("reads text, cut to its cap, and nothing else", () => {
    const data = form({ name: "Asha", file: new Blob(["x"]) });
    expect(readField(data, "name", 2)).toBe("As");
    expect(readField(data, "file", 10)).toBe("");
    expect(readField(data, "missing", 10)).toBe("");
  });
});
