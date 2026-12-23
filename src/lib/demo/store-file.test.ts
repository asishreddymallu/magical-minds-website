import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { HOURLY_CAP, StoreError, UNVERIFIED_HOURLY_CAP, type DemoRequestRecord } from "./store";
import { fileStore, readFileStore } from "./store-file";

const RECORD: DemoRequestRecord = {
  parentName: "Asha Rao",
  phone: "+919876543210",
  childAgeBand: "7-8",
  bestTime: "evening",
  privacyVersion: "draft-2026-12-23",
  consentVersion: "2026-12-23",
  verified: true,
};

const HOUR = 3_600_000;
const T0 = new Date("2026-12-23T10:00:00.000Z");

let folder: string;
let path: string;

beforeEach(async () => {
  folder = await mkdtemp(join(tmpdir(), "demo-store-"));
  path = join(folder, "nested", "demo-requests.jsonl");
});

afterEach(async () => {
  await rm(folder, { recursive: true, force: true });
});

/** A store whose clock reads each time in turn, and whose ids count up. */
function storeAt(...times: Date[]) {
  let id = 0;
  const clock = [...times];
  return fileStore(path, { now: () => clock.shift() ?? T0, randomId: () => `id-${(id += 1)}` });
}

describe("fileStore", () => {
  it("stores one row as the portal's table holds it, creating the folder", async () => {
    expect(await storeAt(T0).submit(RECORD)).toBe("stored");
    expect(await readFileStore(path)).toEqual([
      {
        id: "id-1",
        created_at: T0.toISOString(),
        parent_name: "Asha Rao",
        phone: "+919876543210",
        child_age_band: "7-8",
        best_time: "evening",
        consented_at: T0.toISOString(),
        privacy_version: "draft-2026-12-23",
        consent_version: "2026-12-23",
        verified: true,
        status: "new",
      },
    ]);
  });

  it("is a store of its own kind", () => {
    expect(fileStore(path).kind).toBe("file");
  });

  it("takes the same phone again within 24 hours as already received", async () => {
    const store = storeAt(T0, new Date(T0.getTime() + 23 * HOUR), new Date(T0.getTime() + 25 * HOUR));
    expect(await store.submit(RECORD)).toBe("stored");
    expect(await store.submit({ ...RECORD, parentName: "Asha R" })).toBe("duplicate");
    expect(await store.submit(RECORD)).toBe("stored");
    expect(await readFileStore(path)).toHaveLength(2);
  });

  it("answers busy once 30 requests have come in the last hour, and lets older ones go", async () => {
    const times = Array.from({ length: HOURLY_CAP }, (_, index) => new Date(T0.getTime() + index * 1000));
    const store = storeAt(...times, new Date(T0.getTime() + 40 * 60_000), new Date(T0.getTime() + 61 * 60_000));
    for (let index = 0; index < HOURLY_CAP; index += 1) {
      expect(await store.submit({ ...RECORD, phone: `+9198765${String(index).padStart(5, "0")}` })).toBe("stored");
    }
    expect(await store.submit({ ...RECORD, phone: "+916000000000" })).toBe("busy");
    expect(await store.submit({ ...RECORD, phone: "+916000000000" })).toBe("stored");
  });

  it("answers busy to an unverified request once 5 unverified ones came in the hour, and still takes verified ones", async () => {
    const times = Array.from({ length: UNVERIFIED_HOURLY_CAP + 3 }, (_, index) => new Date(T0.getTime() + index * 1000));
    const store = storeAt(...times);
    const unverified = (index: number) => ({ ...RECORD, verified: false, phone: `+9170000${String(index).padStart(5, "0")}` });
    for (let index = 0; index < UNVERIFIED_HOURLY_CAP; index += 1) expect(await store.submit(unverified(index))).toBe("stored");

    expect(await store.submit(unverified(99))).toBe("busy");
    expect(await store.submit({ ...RECORD, phone: "+916000000001" })).toBe("stored");
    expect(await store.submit(unverified(98))).toBe("busy");
    expect(await readFileStore(path)).toHaveLength(UNVERIFIED_HOURLY_CAP + 1);
  });

  it("takes two at once one after the other, so a double submit stores one row", async () => {
    const store = storeAt(T0, T0);
    expect(await Promise.all([store.submit(RECORD), store.submit(RECORD)])).toEqual(["stored", "duplicate"]);
  });

  it("throws a code when it cannot write, and carries on with the next request", async () => {
    await mkdir(path, { recursive: true });
    const store = storeAt(T0, T0);
    const error = await store.submit(RECORD).catch((thrown: unknown) => thrown);
    expect(error).toBeInstanceOf(StoreError);
    expect((error as StoreError).code).toBe("store-file");
    await rm(path, { recursive: true });
    expect(await store.submit(RECORD)).toBe("stored");
  });

  it("uses the clock and a random id by default", async () => {
    expect(await fileStore(path).submit(RECORD)).toBe("stored");
    const [row] = await readFileStore(path);
    expect(row.id).toMatch(/^[0-9a-f-]{36}$/);
    expect(Date.parse(row.created_at)).toBeGreaterThan(T0.getTime());
  });
});

describe("readFileStore", () => {
  it("has no rows before the first request", async () => {
    expect(await readFileStore(path)).toEqual([]);
  });

  it("passes on any other read error", async () => {
    await mkdir(path, { recursive: true });
    await expect(readFileStore(path)).rejects.toMatchObject({ code: "EISDIR" });
  });

  it("skips blank lines", async () => {
    await mkdir(join(folder, "nested"), { recursive: true });
    await writeFile(path, `\n${JSON.stringify({ id: "a" })}\n\n`);
    expect(await readFileStore(path)).toEqual([{ id: "a" }]);
  });
});
