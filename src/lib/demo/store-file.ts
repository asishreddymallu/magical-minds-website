/**
 * A local build's store (docs/PLAN.md, Phase 8): one JSON line per request in a file under `.next`, as
 * the portal's table would hold it, with the same rules as its function (D40): the same phone within 24
 * hours is a duplicate, and 30 requests in the last hour (5 unverified ones, for an unverified request) is busy. The e2e tests read the file. Never
 * used on Vercel (src/lib/demo/deps.ts), and a fresh build starts it empty.
 */
import { appendFile, mkdir, readFile } from "node:fs/promises";
import { dirname } from "node:path";
import "server-only";
import { DUPLICATE_WINDOW_HOURS, HOURLY_CAP, StoreError, UNVERIFIED_HOURLY_CAP, type DemoRequestRecord, type DemoStore, type StoreOutcome } from "./store";

const HOUR_MS = 3_600_000;

/** A row as the portal's table has it (docs/portal/demo-requests.sql). */
export interface FileStoreRow {
  id: string;
  created_at: string;
  parent_name: string;
  phone: string;
  child_age_band: string;
  best_time: string | null;
  consented_at: string;
  privacy_version: string;
  consent_version: string;
  verified: boolean;
  status: "new";
}

export interface FileStoreOptions {
  now?: () => Date;
  randomId?: () => string;
}

/** The rows so far: none while the file does not exist. */
export async function readFileStore(path: string): Promise<FileStoreRow[]> {
  const text = await readFile(path, "utf8").catch((error: NodeJS.ErrnoException) => {
    if (error.code === "ENOENT") return "";
    throw error;
  });
  return text
    .split("\n")
    .filter((line) => line !== "")
    .map((line) => JSON.parse(line) as FileStoreRow);
}

function toRow(record: DemoRequestRecord, at: Date, id: string): FileStoreRow {
  return {
    id,
    created_at: at.toISOString(),
    parent_name: record.parentName,
    phone: record.phone,
    child_age_band: record.childAgeBand,
    best_time: record.bestTime,
    consented_at: at.toISOString(),
    privacy_version: record.privacyVersion,
    consent_version: record.consentVersion,
    verified: record.verified,
    status: "new",
  };
}

async function submitNow(path: string, record: DemoRequestRecord, at: Date, id: string): Promise<StoreOutcome> {
  const rows = await readFileStore(path);
  const since = (hours: number) => rows.filter((row) => Date.parse(row.created_at) > at.getTime() - hours * HOUR_MS);
  if (since(DUPLICATE_WINDOW_HOURS).some((row) => row.phone === record.phone)) return "duplicate";
  const lastHour = since(1);
  if (lastHour.length >= HOURLY_CAP) return "busy";
  if (!record.verified && lastHour.filter((row) => !row.verified).length >= UNVERIFIED_HOURLY_CAP) return "busy";
  await mkdir(dirname(path), { recursive: true });
  await appendFile(path, `${JSON.stringify(toRow(record, at, id))}\n`, "utf8");
  return "stored";
}

/**
 * One request at a time per file, as the portal's function takes a lock: two at once must not both pass the
 * rules. Shared by every store on the same path, since each request makes its own.
 */
const queues = new Map<string, Promise<unknown>>();

export function fileStore(path: string, options: FileStoreOptions = {}): DemoStore {
  const { now = () => new Date(), randomId = () => crypto.randomUUID() } = options;
  return {
    kind: "file",
    submit(record) {
      const run = (queues.get(path) ?? Promise.resolve()).then(() => submitNow(path, record, now(), randomId())).catch(() => {
        throw new StoreError("store-file");
      });
      queues.set(path, run.catch(() => undefined));
      return run;
    },
  };
}
