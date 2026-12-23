/**
 * What a request records about its consent (docs/PLAN.md, Phase 8, "Consent, and the DPDP Act"): the
 * version of the privacy notice and the version of the consent box's words. The time is the database's
 * own (`consented_at`), never the browser's. A unit test pins each version to a hash of its words, so
 * the words cannot change while the version stays the same.
 */
import { CONSENT_BOX, CONSENT_VERSION } from "@/content/demo-form";
import { PRIVACY, PRIVACY_VERSION, type LegalDocument } from "@/content/legal";

export interface ConsentVersions {
  readonly privacy: string;
  readonly consent: string;
}

export const CONSENT_VERSIONS: ConsentVersions = { privacy: PRIVACY_VERSION, consent: CONSENT_VERSION };

/** The privacy notice's words, in order: what PRIVACY_VERSION stands for. */
export function privacyWording(document: LegalDocument = PRIVACY): string {
  return JSON.stringify(document.sections.map(({ id, heading, paragraphs }) => [id, heading, ...paragraphs]));
}

/** The consent box's words, as a parent reads them: what CONSENT_VERSION stands for. */
export function consentWording(box: Readonly<Record<keyof typeof CONSENT_BOX, string>> = CONSENT_BOX): string {
  return `${box.before}${box.link}${box.after}`;
}
