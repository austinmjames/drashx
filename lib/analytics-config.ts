import "server-only";
import { productionAnalyticsEnvironment } from "./analytics-production-environment.mjs";
import { analyticsTagVersionShown } from "./privacy-notices";
import { currentPrivacyPublication } from "./privacy-publication";
import { createClient } from "./supabase/server";

export function analyticsSettings() {
  // Environment variables alone cannot activate collection.
  if (!productionAnalyticsEnvironment(process.env) || process.env.DRASHX_PUBLIC_METRICS_ENABLED !== "1") return null;
  return {
    /** Read now, never remembered. A quick failure is tried once more; a slow one was already retried by the database client. */
    async policyIsCurrent() {
      const client = await createClient();
      // After the client, which reads the request: a clock read before it would stop pages being prerendered.
      const started = Date.now();
      for (let attempt = 0; attempt < 2 && Date.now() - started < 1_000; attempt++) {
        try {
          // Google's tag may load only once the policy that describes it is the published one, or a later one that keeps its words.
          if (analyticsTagVersionShown(await currentPrivacyPublication(client))) return true;
        } catch { /* tried once more, then off */ }
      }
      return false;
    },
  };
}
