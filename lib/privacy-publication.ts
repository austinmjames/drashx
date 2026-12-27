import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { documentBody, documentBySlug, requiredDocuments, type LegalDocument } from "./legal";
import { reviewedAnalyticsPublication, reviewedAnalyticsDisclosure } from "./analytics-policy-manifest.mjs";
import { analyticsNotice, analyticsTagNotice, analyticsTagPublication, messagesNotice, messagesPublication } from "./privacy-notices";
import type { ApprovedPublication } from "./privacy-notices";
import { selectPrivacyForCutover } from "./privacy-cutover.mjs";
import { loadEffectivePrivacyPublication } from "../supabase/review/load-effective-privacy-publication.mjs";

export const legacyPrivacyVersion = "2026-12-15.1";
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

/** The bundled versions co-exist across the switch; only the active reviewed DB row is used. */
export async function currentPrivacyPublication(client: SupabaseClient | null): Promise<LegalDocument | null> {
  const legacy = documentBySlug("privacy");
  if (!legacy?.requiresAcceptance || legacy.version !== legacyPrivacyVersion) return null;
  if (!reviewed) return legacy;
  if (!disclosure || !client || reviewed.version <= legacyPrivacyVersion) return null;
  const analytics = analyticsNotice(legacy, reviewed, disclosure), messages = analytics && messagesNotice(analytics), tag = messages && analyticsTagNotice(messages);
  if (!analytics || !messages || !tag) return null;
  // Every approved version stays known, so the site keeps working before and after a new one is published.
  const futures = [{ manifest: reviewed, notice: analytics }, { manifest: messagesPublication, notice: messages }, { manifest: analyticsTagPublication, notice: tag }];
  const active = await loadEffectivePrivacyPublication(client, [legacyArchive, ...futures.map(item => item.manifest)]);
  for (const { manifest, notice } of futures) {
    const selected = selectPrivacyForCutover(active, legacyArchive, manifest, legacy, { ...notice, body: documentBody(notice) });
    if (selected) return selected === "legacy" ? legacy : notice;
  }
  return null;
}

export async function currentAgreementDocuments(client: SupabaseClient | null) {
  const privacy = await currentPrivacyPublication(client);
  return privacy ? requiredDocuments().map(doc => doc.slug === "privacy" ? privacy : doc) : null;
}
