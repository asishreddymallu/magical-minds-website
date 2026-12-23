import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { CONSENT_BOX, CONSENT_VERSION } from "@/content/demo-form";
import { PRIVACY, PRIVACY_VERSION } from "@/content/legal";
import { CONSENT_VERSIONS, consentWording, privacyWording } from "./consent";

const sha256 = (text: string): string => createHash("sha256").update(text, "utf8").digest("hex");

/**
 * Each version of the words, pinned to a hash of them (docs/PLAN.md, Phase 8, "Consent, and the DPDP Act").
 * A request records the versions, so a version must always mean the same words. When this fails:
 * - "the words changed": give the version a new value (src/content/legal.ts or demo-form.ts), then
 * - "no hash pinned": add the new version here with the hash the failure prints. Keep the old lines:
 *   stored requests still name them.
 */
const PRIVACY_HASHES: Readonly<Record<string, string>> = {
  "draft-2026-12-23": "bf2375104544243bd1e03cf69f9d7811a452b4c3550c44d078daf59305d7bafe",
  // 8c: the form asks four things (the optional best time too); the consent record, Supabase, Resend and Turnstile are named.
  "draft-2026-12-23.2": "e7cb83a1f4e3937f05d23d38d1e3243fcc30c04b19fb10f8683fbcbd137fb2bc",
};

const CONSENT_HASHES: Readonly<Record<string, string>> = {
  "2026-12-23": "931ee8fb6901e2c3fda26c46bd6391a96bf5c1926cd062e0e4f488b5a7c02a47",
};

describe("the consent record's versions", () => {
  it("records the privacy notice's version and the consent box's version", () => {
    expect(CONSENT_VERSIONS).toEqual({ privacy: PRIVACY_VERSION, consent: CONSENT_VERSION });
  });

  it("pins the privacy notice's words to PRIVACY_VERSION", () => {
    expect(PRIVACY_HASHES[PRIVACY_VERSION], `no hash pinned for PRIVACY_VERSION "${PRIVACY_VERSION}"`).toBeDefined();
    expect(sha256(privacyWording()), `the words changed while PRIVACY_VERSION stayed "${PRIVACY_VERSION}"`).toBe(
      PRIVACY_HASHES[PRIVACY_VERSION],
    );
  });

  it("pins the consent box's words to CONSENT_VERSION", () => {
    expect(CONSENT_HASHES[CONSENT_VERSION], `no hash pinned for CONSENT_VERSION "${CONSENT_VERSION}"`).toBeDefined();
    expect(sha256(consentWording()), `the words changed while CONSENT_VERSION stayed "${CONSENT_VERSION}"`).toBe(
      CONSENT_HASHES[CONSENT_VERSION],
    );
  });

  it("changes the privacy wording when any heading or paragraph changes", () => {
    const [first, ...rest] = PRIVACY.sections;
    const edited = { ...PRIVACY, sections: [{ ...first, paragraphs: [...first.paragraphs, "A new line."] }, ...rest] };
    expect(privacyWording(edited)).not.toBe(privacyWording());
    expect(privacyWording({ ...PRIVACY, sections: [{ ...first, heading: "Another heading" }, ...rest] })).not.toBe(privacyWording());
  });

  it("reads the consent box as one sentence, the link's words included", () => {
    expect(consentWording()).toBe(`${CONSENT_BOX.before}privacy notice${CONSENT_BOX.after}`);
    expect(consentWording({ ...CONSENT_BOX, link: "notice" })).not.toBe(consentWording());
  });
});
