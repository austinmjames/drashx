import "server-only";
import { productionAnalyticsEnvironment } from "./analytics-production-environment.mjs";
import { currentPrivacyPublication, legacyPrivacyVersion } from "./privacy-publication";
import { analyticsPoolOptions } from "./analytics-budget-settings.mjs";
import { reviewedAnalyticsPublication } from "./analytics-policy-manifest.mjs";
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
        return (await currentPrivacyPublication(await createClient()))?.version === proof.version;
      } catch {
        return false;
      }
    },
  };
}
