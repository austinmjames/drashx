import "server-only";
import { productionAnalyticsEnvironment } from "./analytics-production-environment.mjs";
import { analyticsTagVersionShown } from "./privacy-notices";
import { currentPrivacyPublication } from "./privacy-publication";
import { createClient } from "./supabase/server";

export function analyticsSettings() {
  // Environment variables alone cannot activate collection.
  if (!productionAnalyticsEnvironment(process.env) || process.env.DRASHX_PUBLIC_METRICS_ENABLED !== "1") return null;
  return {
    async policyIsCurrent() {
      try {
        // Google's tag may load only once the policy that describes it is the published one, or a later one that keeps its words.
        return analyticsTagVersionShown(await currentPrivacyPublication(await createClient()));
      } catch { return false; }
    },
  };
}
