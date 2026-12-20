import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { documentBody, documentBySlug, requiredDocuments, type LegalDocument } from "./legal";
import { reviewedAnalyticsPublication, reviewedAnalyticsDisclosure } from "./analytics-policy-manifest.mjs";
import { selectPrivacyForCutover } from "./privacy-cutover.mjs";
import { loadEffectivePrivacyPublication } from "../supabase/review/load-effective-privacy-publication.mjs";

export const legacyPrivacyVersion = "2026-12-15.1";
type ApprovedPublication = {version:string;publishedAt:string;title:string;sha256:string};
const reviewed = reviewedAnalyticsPublication as ApprovedPublication | null;
const disclosure = reviewedAnalyticsDisclosure as string | null;
export const preparedPrivacyCutover = reviewed !== null;

// The stored legal-acceptance record is immutable. Its historical contact
// address is intentionally not replaced with the updated support link shown
// by the current site; this exact archived record is the only legacy match.
const legacyArchive = {
  version: legacyPrivacyVersion,
  publishedAt: "2026-12-15T15:37:00.000Z",
  title: "Privacy Policy",
  sha256: "5cd45f358e51be27c8d8c7c85dc6d44c1486f3fee8f6458602edcccd400f55fa",
};

function futureNotice(legacy: LegalDocument, manifest: ApprovedPublication, text: string): LegalDocument | null {
  const section = "Cookies and analytics";
  if (legacy.sections.filter(item => item.heading === section).length !== 1) return null;
  return {
    ...legacy, version: manifest.version, publishedAt: manifest.publishedAt, title: manifest.title,
    sections: legacy.sections.map(item => item.heading === section
      ? {...item, paragraphs:["A Supabase cookie is necessary to keep you signed in.", text]}
      : item),
  };
}

/** The bundled versions co-exist across the switch; only the active reviewed DB row is used. */
export async function currentPrivacyPublication(client: SupabaseClient | null): Promise<LegalDocument | null> {
  const legacy = documentBySlug("privacy");
  if (!legacy?.requiresAcceptance || legacy.version !== legacyPrivacyVersion) return null;
  if (!reviewed) return legacy;
  if (!disclosure || !client || reviewed.version <= legacyPrivacyVersion) return null;
  const future = futureNotice(legacy, reviewed, disclosure);
  if (!future) return null;
  const active = await loadEffectivePrivacyPublication(client, [legacyArchive, reviewed]);
  const selected = selectPrivacyForCutover(active, legacyArchive, reviewed, legacy, { ...future, body: documentBody(future) });
  return selected === "legacy" ? legacy : selected === "future" ? future : null;
}

export async function currentAgreementDocuments(client: SupabaseClient | null) {
  const privacy = await currentPrivacyPublication(client);
  return privacy ? requiredDocuments().map(doc => doc.slug === "privacy" ? privacy : doc) : null;
}
