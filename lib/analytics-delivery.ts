import { analyticsNoticeVersion, analyticsVisitPattern, type PublicAnalyticsPage } from "./analytics-privacy";
import { isJsonRequest, readSmallJson, RequestBodyTooLarge } from "./request-json";

export const ga4MeasurementId = "G-95391PP058";
export const publicAnalyticsLabels = {
  home: ["Home", "/"],
  browse: ["Browse", "/browse"],
  public_reader: ["Public Reader", "/read"],
  user_guide: ["User Guide", "/help/user-guide"],
  changelog: ["Changelog", "/changelog"],
} as const satisfies Record<PublicAnalyticsPage, readonly [string, string]>;

type PageView = { version: number; page: PublicAnalyticsPage; visit: string };

export function readPublicPageView(input: unknown): PageView | null {
  if (!input || typeof input !== "object" || Array.isArray(input)) return null;
  const keys = Object.keys(input);
  const { version, page, visit } = input as Record<string, unknown>;
  if (keys.length !== 3 || version !== analyticsNoticeVersion || typeof page !== "string" ||
      !Object.hasOwn(publicAnalyticsLabels, page) || typeof visit !== "string" ||
      !analyticsVisitPattern.test(visit)) return null;
  return { version, page: page as PublicAnalyticsPage, visit };
}

export function publicPageViewPayload(view: PageView) {
  const [title, path] = publicAnalyticsLabels[view.page];
  return {
    client_id: view.visit,
    consent: { ad_user_data: "DENIED", ad_personalization: "DENIED" },
    events: [{
      name: "page_view",
      // Google counts a visitor only when a page view carries both of these. The session is the first half of the
      // tab's random number, so nothing new is sent. 1 is the smallest value Google accepts; reading time is not measured.
      params: { session_id: view.visit.split(".")[0], engagement_time_msec: 1, page_title: title, page_location: "https://www.drashx.com" + path, page_referrer: "" },
    }],
  };
}

type MetricsOptions = {
  enabled: boolean;
  origin: string;
  // An atomic private counter. Takes no request or visitor data.
  authorize: () => Promise<boolean>;
  reserve?: () => Promise<boolean>;
  deliver: (payload: ReturnType<typeof publicPageViewPayload>) => Promise<boolean>;
};

const headers = { "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex" };
const reply = (status: number) => new Response(null, { status, headers });

/** Strict first-party endpoint. The server constructs every outbound field. */
export async function handlePublicPageView(request: Request, options: MetricsOptions) {
  if (!options.enabled) return reply(404);
  const requestOrigin = request.headers.get("origin");
  const fetchSite = request.headers.get("sec-fetch-site");
  // A browser may omit or null out Origin under no-referrer. Only positive
  // same-origin Fetch Metadata can substitute; reject a different origin.
  const fromSameOrigin = requestOrigin === options.origin ||
    ((!requestOrigin || requestOrigin === "null") && fetchSite === "same-origin");
  if (request.method !== "POST" || !fromSameOrigin ||
      fetchSite === "cross-site" || fetchSite === "same-site") return reply(403);
  if (request.headers.get("sec-gpc")?.trim() === "1") return reply(403);
  if (!isJsonRequest(request)) return reply(415);
  let view: PageView | null;
  try { view = readPublicPageView(await readSmallJson(request, 240)); }
  catch (error) { return reply(error instanceof RequestBodyTooLarge ? 413 : 400); }
  if (!view) return reply(400);
  if (!options.reserve) return reply(503);
  try {
    if (await options.authorize() !== true) return reply(503);
    // Spend at most one permit for each validated attempt. No refund or retry:
    // we cannot tell whether a failed response reached the provider.
    if (await options.reserve() !== true) return reply(503);
  } catch { return reply(503); }
  try { return reply(await options.deliver(publicPageViewPayload(view)) ? 204 : 503); }
  catch { return reply(503); }
}
