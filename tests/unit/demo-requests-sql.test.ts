import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { AGE_BANDS, BEST_TIMES } from "@/content/demo-form";
import { PORTAL_DEMO_REQUESTS_PATH } from "@/lib/demo/notify";
import { normaliseIndianMobile } from "@/lib/demo/phone";
import { NAME_LIMITS } from "@/lib/demo/schema";
import { DUPLICATE_WINDOW_HOURS, HOURLY_CAP, STORE_OUTCOMES, UNVERIFIED_HOURLY_CAP } from "@/lib/demo/store";
import { RPC_NAME, rpcArguments } from "@/lib/demo/store-supabase";

/**
 * docs/portal/demo-requests.sql is run by hand in the portal's project, so nothing else would notice it
 * drifting from the website: the age bands and times (D36), the name and phone checks, the function's
 * arguments as the website sends them, its answers and D40's limits, and who may call it (D37).
 */
const SQL = readFileSync(join(process.cwd(), "docs", "portal", "demo-requests.sql"), "utf8");
/** The SQL without its comments, so no check can pass on a line that is commented out. */
const CODE = SQL.split("\n")
  .map((line) => line.replace(/--.*$/, ""))
  .join("\n");

const quotedIn = (pattern: RegExp) => [...(CODE.match(pattern)?.[1] ?? "").matchAll(/'([^']*)'/g)].map(([, value]) => value);
const SIGNATURE = "public.submit_demo_request(text, text, text, text, text, text, text, boolean)";

describe("docs/portal/demo-requests.sql", () => {
  it("allows exactly the website's age bands and best times", () => {
    expect(quotedIn(/child_age_band in \(([^)]*)\)/)).toEqual(AGE_BANDS.map(({ value }) => value));
    expect(quotedIn(/best_time in \(([^)]*)\)/)).toEqual(BEST_TIMES.map(({ value }) => value));
  });

  it("checks the name's length as the website does, and refuses what would make an export unsafe", () => {
    expect(CODE).toContain(`char_length(parent_name) between ${NAME_LIMITS.min} and ${NAME_LIMITS.max}`);
    expect(CODE).toContain("parent_name !~ '^[-=+@]'");
    expect(CODE).toContain("parent_name !~ '[[:cntrl:]]'");
  });

  it("accepts every phone number the website stores, and nothing else", () => {
    const pattern = new RegExp(CODE.match(/phone ~ '([^']+)'/)?.[1] ?? "$^");
    for (const raw of ["98765 43210", "+91 98765-43210", "09876543210", "919876543210", "6000000000"]) {
      expect(normaliseIndianMobile(raw), raw).toMatch(pattern);
    }
    for (const stored of ["9876543210", "+915876543210", "+91987654321", "+9198765432100", "+91 9876543210"]) {
      expect(stored).not.toMatch(pattern);
    }
  });

  it("takes the function's arguments by the names, and in the order, the website sends them", () => {
    const parameters = CODE.match(new RegExp(`create or replace function public\\.${RPC_NAME}\\(([^)]*)\\)`))?.[1] ?? "";
    const names = parameters.split(",").map((parameter) => parameter.trim().split(/\s+/)[0]);
    const sent = rpcArguments({ parentName: "", phone: "", childAgeBand: "5-6", bestTime: null, privacyVersion: "", consentVersion: "", verified: false }, "");

    expect(names).toEqual(Object.keys(sent));
  });

  it("answers only what the website reads, under D40's limits", () => {
    expect(new Set([...CODE.matchAll(/return '(\w+)'/g)].map(([, outcome]) => outcome))).toEqual(new Set(STORE_OUTCOMES));
    expect(CODE).toContain(`r.created_at > now() - interval '${DUPLICATE_WINDOW_HOURS} hours'`);
    expect(CODE).toMatch(new RegExp(`interval '1 hour'\\) >= ${HOURLY_CAP}\\s+or \\(p_verified is not true and \\(`));
    expect(CODE).toMatch(new RegExp(`and not r\\.verified\\s+\\) >= ${UNVERIFIED_HOURLY_CAP}\\) then\\s+return 'busy'`));
    expect(CODE.indexOf("return 'duplicate'")).toBeLessThan(CODE.indexOf("return 'busy'"));
  });

  it("lets only anon call the function, which checks the secret first and runs with an empty search path (D37)", () => {
    const body = CODE.slice(CODE.indexOf(`function public.${RPC_NAME}(`), CODE.indexOf("return 'stored'"));
    expect(body).toMatch(/security definer\s+set search_path = ''/);
    expect(body.indexOf("raise exception 'not allowed' using errcode = '42501'")).toBeLessThan(body.indexOf("public.demo_requests"));

    const grants = [...CODE.matchAll(/grant execute on function (public\.\w+\([^)]*\)) to (\w+);/g)].map(([, fn, role]) => [fn, role]);
    expect(grants).toEqual([[SIGNATURE, "anon"]]);
    expect(CODE).toContain(`revoke all on function ${SIGNATURE}\n  from public, anon, authenticated, service_role;`);
  });

  it("closes the table to everyone but admins, who may only read, change the status and delete", () => {
    expect(CODE).toContain("alter table public.demo_requests enable row level security;");
    expect(CODE).toContain("revoke all on table public.demo_requests from public, anon, authenticated, service_role;");
    const tableGrants = [...CODE.matchAll(/grant ([^;]+) on table public\.demo_requests to (\w+);/g)].map(([, what, role]) => `${what} to ${role}`);
    expect(tableGrants).toEqual(["select, delete to authenticated", "update (status) to authenticated"]);
    expect(CODE.match(/using \(\(select public\.is_admin\(\)\)\)/g)).toHaveLength(3);
  });

  it("deletes requests nightly by D43's rule", () => {
    expect(CODE).toContain("r.created_at < now() - interval '6 months'");
    expect(CODE).toMatch(/cron\.schedule\(\s+'magicalminds-delete-demo-requests',\s+'30 21 \* \* \*',/);
  });

  it("holds no secret: the Vault step is a comment with a placeholder", () => {
    expect(SQL).toMatch(/^-- select vault\.create_secret\('<the-64-character-hash>'/m);
    expect(CODE).not.toContain("vault.create_secret");
    expect(SQL).not.toMatch(/\b[0-9a-f]{64}\b|sb_secret_[A-Za-z0-9]/);
  });

  it("specifies the portal page at the path the website's email links to", () => {
    expect(SQL).toContain(`-- Route: ${PORTAL_DEMO_REQUESTS_PATH}.`);
  });
});
