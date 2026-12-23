import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DEMO_ENV_NAMES } from "@/lib/env/parse-demo-env";

const tasks: Array<() => Promise<void>> = [];

vi.mock("next/server", () => ({ after: (task: () => Promise<void>) => tasks.push(task) }));
vi.mock("next/headers", () => ({ headers: async () => new Headers({ host: "localhost:3101", "x-real-ip": "127.0.0.1" }) }));

const FILLED = { name: "Asha Rao", phone: "+91 98765 43210", age: "9-10", time: "", consent: "yes" };

function form(fields: Record<string, string>): FormData {
  const data = new FormData();
  for (const [name, value] of Object.entries(fields)) data.append(name, value);
  return data;
}

let folder: string;

function stubEnv(withKeys: boolean) {
  for (const name of DEMO_ENV_NAMES) vi.stubEnv(name, "");
  vi.stubEnv("NEXT_PUBLIC_PORTAL_URL", "http://localhost:3000/login");
  vi.stubEnv("NEXT_PUBLIC_SITE_URL", "http://localhost:3001");
  if (withKeys) {
    vi.stubEnv("TURNSTILE_SITE_KEY", "1x00000000000000000000BB");
    vi.stubEnv("TURNSTILE_SECRET_KEY", "1x0000000000000000000000000000000AA");
  }
}

beforeEach(async () => {
  folder = await mkdtemp(join(tmpdir(), "book-demo-"));
  vi.spyOn(process, "cwd").mockReturnValue(folder);
  vi.spyOn(console, "info").mockImplementation(() => undefined);
  tasks.length = 0;
});

afterEach(async () => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  vi.resetModules();
  await rm(folder, { recursive: true, force: true });
});

describe("bookDemo", () => {
  it("stores a request posted without JavaScript as unverified, and queues the email after the response", async () => {
    stubEnv(true);
    const { bookDemo } = await import("./actions");

    const state = await bookDemo({ status: "idle" }, form(FILLED));

    expect(state).toEqual({ status: "sent", firstName: "Asha", dryRun: false });
    const [row] = (await readFile(join(folder, ".next", "demo-requests.local.jsonl"), "utf8")).trim().split("\n").map((line) => JSON.parse(line));
    expect(row).toMatchObject({ parent_name: "Asha Rao", phone: "+919876543210", child_age_band: "9-10", best_time: null, verified: false, status: "new" });
    expect(tasks).toHaveLength(1);
    await tasks[0]();
    const outbox = await readFile(join(folder, ".next", "demo-outbox.local.jsonl"), "utf8");
    expect(outbox).toContain("Not spam-checked");
    expect(outbox).not.toContain("9876543210");
    expect(outbox).toContain("http://localhost:3000/admin/demo-requests");
  });

  it("stores a request with the test token as verified", async () => {
    stubEnv(true);
    const { bookDemo } = await import("./actions");

    await bookDemo({ status: "idle" }, form({ ...FILLED, "cf-turnstile-response": "XXXX.DUMMY.TOKEN.XXXX" }));

    expect(await readFile(join(folder, ".next", "demo-requests.local.jsonl"), "utf8")).toContain('"verified":true');
  });

  it("ignores the previous state, which without JavaScript is whatever the visitor sends", async () => {
    stubEnv(true);
    const { bookDemo } = await import("./actions");
    const forged = { status: "sent", firstName: "<script>", dryRun: true } as const;

    expect(await bookDemo(forged, form({ ...FILLED, phone: "" }))).toMatchObject({ status: "invalid", errors: { phone: "missing" } });
  });

  it("answers closed and stores nothing without the form's settings", async () => {
    stubEnv(false);
    const { bookDemo } = await import("./actions");

    expect(await bookDemo({ status: "idle" }, form(FILLED))).toEqual({ status: "closed" });
    await expect(readFile(join(folder, ".next", "demo-requests.local.jsonl"), "utf8")).rejects.toMatchObject({ code: "ENOENT" });
  });
});
