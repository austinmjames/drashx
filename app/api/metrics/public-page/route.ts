import { analyticsSettings } from "@/lib/analytics-config";
import { analyticsReservation } from "@/lib/analytics-budget-server.mjs";
import { ga4MeasurementId, handlePublicPageView } from "@/lib/analytics-delivery";

// No browser tag, advertising ID, project/account data, forwarding headers,
// cookies, or URLs from the request are sent to the provider.

export async function POST(request: Request) {
  const settings = analyticsSettings();
  return handlePublicPageView(request, {
    enabled: settings !== null && new URL(request.url).origin === settings.origin,
    origin: settings?.origin ?? "",
    authorize: async () => settings ? settings.policyIsCurrent() : false,
    reserve: settings ? analyticsReservation(settings.budget) : undefined,
    async deliver(payload) {
      if (!settings) return false;
      const endpoint = new URL("https://www.google-analytics.com/mp/collect");
      endpoint.searchParams.set("measurement_id", ga4MeasurementId);
      endpoint.searchParams.set("api_secret", settings.secret);
      const response = await fetch(endpoint, {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload),
        cache: "no-store", redirect: "error", signal: AbortSignal.timeout(2500),
      });
      return response.ok;
    },
  });
}
