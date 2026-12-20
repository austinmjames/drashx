import "server-only";
import { PRIVACY_VERSION } from "./legal";
import { analyticsPoolOptions } from "./analytics-budget-settings.mjs";

export const analyticsPolicyTarget: string = "2026-12-16.1";

export function analyticsSettings() {
  const secret = process.env.DRASHX_GA4_MEASUREMENT_SECRET?.trim();
  // This is deliberately off in all builds using the currently published
  // no-analytics policy, even if a secret or toggle is configured by mistake.
  if (process.env.DRASHX_PUBLIC_METRICS_ENABLED !== "1" || PRIVACY_VERSION !== analyticsPolicyTarget || !secret) return null;
  const budget = analyticsPoolOptions(process.env);
  return budget ? { secret, budget, origin: "https://www.drashx.com" } : null;
}
