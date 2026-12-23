import { mkdir, mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { demoRequestsLink, escapeHtml, NOTICE_WORDS, noticeEmail, NotifyError, outboxNotifier, RESEND_URL, resendNotifier, type DemoNotice } from "./notify";

const NOTICE: DemoNotice = { firstName: "Asha", childAgeBand: "5-6", bestTime: "evening", verified: true };
const PORTAL = "https://portal.example.com/login";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("noticeEmail (D38)", () => {
  it("says who, the age band and the best time, with a link to the portal's page", () => {
    const email = noticeEmail(NOTICE, PORTAL);
    expect(email.subject).toBe("New demo request");
    expect(email.text).toBe(
      ["New demo request", "", "Parent: Asha", "Child's age: 5 to 6", "Best time: Evening", "", `${NOTICE_WORDS.withLink} https://portal.example.com/admin/demo-requests`].join("\n"),
    );
    expect(email.html).toContain('<a href="https://portal.example.com/admin/demo-requests">');
  });

  it("has no field for a phone number, so none can be in it", () => {
    const email = noticeEmail({ ...NOTICE, phone: "+919876543210" } as DemoNotice, PORTAL);
    expect(JSON.stringify(email)).not.toMatch(/\d{10}/);
  });

  it("names no one in the subject", () => {
    expect(noticeEmail(NOTICE, PORTAL).subject).not.toContain("Asha");
  });

  it("says when no time was given, and when the request was not spam-checked (D39)", () => {
    const email = noticeEmail({ ...NOTICE, bestTime: null, verified: false }, PORTAL);
    expect(email.text).toContain("Best time: Not given");
    expect(email.text).toContain(NOTICE_WORDS.unverified);
    expect(email.html).toContain(escapeHtml(NOTICE_WORDS.unverified));
  });

  it("shows a value it has no label for as it is", () => {
    expect(noticeEmail({ ...NOTICE, childAgeBand: "14-15" as DemoNotice["childAgeBand"] }, null).text).toContain("Child's age: 14-15");
  });

  it("escapes the name in the HTML, and keeps it as typed in the text", () => {
    const email = noticeEmail({ ...NOTICE, firstName: `O'Neil<b>&"` }, PORTAL);
    expect(email.html).toContain("O&#39;Neil&lt;b&gt;&amp;&quot;");
    expect(email.html).not.toContain("<b>");
    expect(email.text).toContain(`Parent: O'Neil<b>&"`);
  });

  it("points to the portal's page in words when there is no portal URL", () => {
    const email = noticeEmail(NOTICE, null);
    expect(email.text).toContain(NOTICE_WORDS.withoutLink);
    expect(email.html).not.toContain("<a ");
  });
});

describe("demoRequestsLink", () => {
  it("is the page on the portal's own address", () => {
    expect(demoRequestsLink("http://localhost:3000/login")).toBe("http://localhost:3000/admin/demo-requests");
  });

  it("is null without a usable portal URL", () => {
    expect(demoRequestsLink(null)).toBeNull();
    expect(demoRequestsLink("")).toBeNull();
    expect(demoRequestsLink("not a url")).toBeNull();
  });
});

describe("resendNotifier", () => {
  const CONFIG = { apiKey: "re_abcdefgh", to: "academy@example.com", from: "Magical Minds <demo@example.com>" };
  const email = noticeEmail(NOTICE, PORTAL);

  it("posts the email to Resend with the key as a bearer token", async () => {
    const fetch = vi.fn(async () => new Response(JSON.stringify({ id: "1" })));
    await resendNotifier(CONFIG, { fetch })(email);
    const [url, init] = fetch.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe(RESEND_URL);
    expect(init.method).toBe("POST");
    expect(init.headers).toEqual({ Authorization: "Bearer re_abcdefgh", "Content-Type": "application/json" });
    expect(init.signal).toBeInstanceOf(AbortSignal);
    expect(JSON.parse(init.body as string)).toEqual({ from: CONFIG.from, to: [CONFIG.to], subject: email.subject, text: email.text, html: email.html });
  });

  it("throws a code on an error status", async () => {
    const fetch = vi.fn(async () => new Response("{}", { status: 403 }));
    await expect(resendNotifier(CONFIG, { fetch })(email)).rejects.toMatchObject({ name: "NotifyError", code: "notify-http-403", message: "notify-http-403" });
  });

  it("tells a timeout from a dropped connection", async () => {
    const timedOut = vi.fn(async () => {
      throw new DOMException("timed out", "TimeoutError");
    });
    const dropped = vi.fn(async () => {
      throw new TypeError("fetch failed");
    });
    await expect(resendNotifier(CONFIG, { fetch: timedOut })(email)).rejects.toMatchObject({ code: "notify-timeout" });
    await expect(resendNotifier(CONFIG, { fetch: dropped })(email)).rejects.toMatchObject({ code: "notify-network" });
  });

  it("uses the global fetch by default", async () => {
    const fetch = vi.fn(async () => new Response("{}"));
    vi.stubGlobal("fetch", fetch);
    await resendNotifier(CONFIG)(email);
    expect(fetch).toHaveBeenCalledOnce();
  });
});

describe("outboxNotifier", () => {
  it("writes each email as a JSON line, for a local build's tests to read", async () => {
    const folder = await mkdtemp(join(tmpdir(), "demo-outbox-"));
    const path = join(folder, "nested", "outbox.jsonl");
    const email = noticeEmail(NOTICE, PORTAL);
    try {
      await outboxNotifier(path, () => new Date("2026-12-23T10:00:00.000Z"))(email);
      await outboxNotifier(path)(email);
      const lines = (await readFile(path, "utf8")).trim().split("\n").map((line) => JSON.parse(line));
      expect(lines[0]).toEqual({ at: "2026-12-23T10:00:00.000Z", ...email });
      expect(lines).toHaveLength(2);
    } finally {
      await rm(folder, { recursive: true, force: true });
    }
  });

  it("throws a code when it cannot write", async () => {
    const folder = await mkdtemp(join(tmpdir(), "demo-outbox-"));
    try {
      await mkdir(join(folder, "outbox.jsonl"));
      await expect(outboxNotifier(join(folder, "outbox.jsonl"))(noticeEmail(NOTICE, null))).rejects.toEqual(new NotifyError("notify-file"));
    } finally {
      await rm(folder, { recursive: true, force: true });
    }
  });
});

describe("escapeHtml", () => {
  it("escapes the five characters that matter in HTML", () => {
    expect(escapeHtml(`<a href="x">'&'</a>`)).toBe("&lt;a href=&quot;x&quot;&gt;&#39;&amp;&#39;&lt;/a&gt;");
  });
});
