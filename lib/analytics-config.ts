import "server-only";
import { productionAnalyticsEnvironment } from "./analytics-production-environment.mjs";
import { currentPrivacyPublication, legacyPrivacyVersion } from "./privacy-publication";
import { analyticsPoolOptions } from "./analytics-budget-settings.mjs";
import { reviewedAnalyticsDisclosure, reviewedAnalyticsPublication } from "./analytics-policy-manifest.mjs";
import { createClient } from "./supabase/server";

export function analyticsSettings() {
  const secret = process.env.DRASHX_GA4_MEASUREMENT_SECRET?.trim();
  const proof = reviewedAnalyticsPublication as {version:string;publishedAt:string;title:string;sha256:string} | null;
  // Environment variables alone cannot activate collection.
  if (!productionAnalyticsEnvironment(process.env) || process.env.DRASHX_PUBLIC_METRICS_ENABLED !== "1" || !proof ||
      proof.version <= legacyPrivacyVersion || !secret) return null;
  const budget = analyticsPoolOptions(process.env);
  if (!budget) return null;
  return {
    secret, budget, origin: "https://www.drashx.com",
    async policyIsCurrent() {
      try {
        const notice = await currentPrivacyPublication(await createClient());
        // Any approved policy from this version on, as long as it still shows the approved analytics wording.
        return notice !== null && notice.version >= proof.version && notice.sections.some(section => section.paragraphs.includes(reviewedAnalyticsDisclosure as string));
      } catch {
        return false;
      }
    },
  };
}
