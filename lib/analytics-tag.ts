import { analyticsVisitPattern } from "./analytics-privacy";

/** The site's Google Analytics stream. It is public by design. */
export const ga4MeasurementId = "G-95391PP058";
export type AnalyticsMode = "off" | "basic" | "full";
export type AnalyticsPage = { title: string; path: string };

// Each entry is a kind of page. The real address, book, project, person and search words are never sent.
const pages: readonly (readonly [RegExp, string, string])[] = [
  [/^\/$/, "Home", "/"],
  [/^\/read\//, "Public Reader", "/read"],
  [/^\/browse(\/|$)/, "Browse", "/browse"],
  [/^\/(search|library)(\/|$)/, "Search", "/search"],
  [/^\/share(\/|$)/, "Shared verse", "/share"],
  [/^\/people\//, "Public profile", "/people"],
  [/^\/published-(projects|works)\//, "Published work", "/published"],
  [/^\/help(\/|$)/, "User Guide", "/help"],
  [/^\/changelog(\/|$)/, "Changelog", "/changelog"],
  [/^\/pricing(\/|$)/, "Pricing", "/pricing"],
  [/^\/legal(\/|$)/, "Legal", "/legal"],
  [/^\/login(\/|$)/, "Log in", "/login"],
  [/^\/register\/check-email(\/|$)/, "Check email", "/register/check-email"],
  [/^\/register(\/|$)/, "Register", "/register"],
  [/^\/projects\/new(\/|$)/, "New project", "/projects/new"],
  [/^\/projects\/[^/]+\/commentary(\/|$)/, "Editor", "/projects/editor"],
  [/^\/projects\/[^/]+\/export(\/|$)/, "Export", "/projects/export"],
  [/^\/projects\/[^/]+/, "Project", "/projects/project"],
  [/^\/projects(\/|$)/, "Projects", "/projects"],
  [/^\/research(\/|$)/, "Research", "/research"],
  [/^\/review(\/|$)/, "Notifications", "/review"],
  [/^\/(profile|settings)(\/|$)/, "Account", "/account"],
];

/** Null where the address itself can grant access, or is for administrators: nothing is loaded or counted there. */
export function analyticsPage(pathname: string): AnalyticsPage | null {
  if (/^\/(auth|join|invite|admin|messages|shared-works|published-research)(\/|$)/.test(pathname) || /\/link-share(\/|$)/.test(pathname)) return null;
  const found = pages.find(([match]) => match.test(pathname));
  return found ? { title: found[1], path: found[2] } : { title: "Other", path: "/other" };
}

/** Campaign tags from the first address, when they are plain words. Anything that could be personal is dropped. */
export function campaignQuery(search: string) {
  const kept = new URLSearchParams(), given = new URLSearchParams(search.slice(0, 2048));
  for (const key of ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term"]) {
    const value = given.get(key)?.trim().toLowerCase();
    if (value && /^[a-z0-9][a-z0-9_-]{0,39}$/.test(value) && !/\d{7,}|[0-9a-f]{24,}/.test(value)) kept.set(key, value);
  }
  const query = kept.toString();
  return query && `?${query}`;
}

/** The site that linked here, never the page on it. */
export function referringSite(referrer: string, origin: string) {
  try { const url = new URL(referrer); return url.origin === origin || !/^https?:$/.test(url.protocol) ? "" : `${url.origin}/`; }
  catch { return ""; }
}

export type AnalyticsEvent = "sign_up" | "login" | "project_created" | "export_started" | "share" | "search_used";

/** What Google may store. Personalized ads stay off always: a reader's interest in scripture must never choose their ads. */
export function consentFor(mode: Exclude<AnalyticsMode, "off">) {
  const more = mode === "full" ? "granted" : "denied";
  return { analytics_storage: "granted", ad_storage: more, ad_user_data: more, ad_personalization: "denied" } as const;
}

type TagWindow = Window & { dataLayer?: unknown[]; gtag?: (...args: unknown[]) => void; [disabled: `ga-disable-${string}`]: boolean | undefined };
let running: AnalyticsMode = "off";
const tag = () => (window as unknown as TagWindow).gtag;

/** Loads Google's tag once, or changes what it may do. Nothing is requested from Google before this runs. */
export function startAnalytics(mode: Exclude<AnalyticsMode, "off">, { visitor, member }: { visitor: string | null; member: string | null }) {
  const page = window as unknown as TagWindow, first = !page.gtag;
  page[`ga-disable-${ga4MeasurementId}`] = false;
  if (first) {
    page.dataLayer = [];
    // Google's tag reads the arguments object itself, so this cannot be an array.
    page.gtag = function () { page.dataLayer!.push(arguments); }; // eslint-disable-line prefer-rest-params
    page.gtag("consent", "default", consentFor(mode));
    page.gtag("js", new Date());
  } else if (running !== mode) page.gtag!("consent", "update", consentFor(mode));
  if (first || running !== mode) page.gtag!("config", ga4MeasurementId, {
    send_page_view: false,
    ...(visitor && analyticsVisitPattern.test(visitor) ? { client_id: visitor } : {}),
    ...(mode === "full" && member ? { user_id: member } : {}),
    allow_google_signals: mode === "full",
    allow_ad_personalization_signals: false,
    cookie_expires: 395 * 24 * 60 * 60,
    cookie_flags: "SameSite=Lax;Secure",
  });
  running = mode;
  if (!first) return;
  const script = document.createElement("script");
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtag/js?id=${ga4MeasurementId}`;
  document.head.append(script);
}

/** Sets the general address every later hit carries, then counts the page. */
export function countPage(page: AnalyticsPage, { query = "", referrer = "", member }: { query?: string; referrer?: string; member: boolean }) {
  tag()?.("set", { page_location: `https://www.drashx.com${page.path}${query}`, page_title: page.title, page_referrer: referrer });
  tag()?.("set", "user_properties", { member: member ? "yes" : "no" });
  tag()?.("event", "page_view");
}

/** Counts that something happened, never what it was about. Does nothing while analytics is off. */
export function countEvent(name: AnalyticsEvent) { if (running !== "off") tag()?.("event", name); }

/** Stops at once and removes what Google's tag stored here. */
export function stopAnalytics() {
  if (running !== "off") {
    (window as unknown as TagWindow)[`ga-disable-${ga4MeasurementId}`] = true;
    tag()?.("consent", "update", { analytics_storage: "denied", ad_storage: "denied", ad_user_data: "denied", ad_personalization: "denied" });
    running = "off";
  }
  const host = location.hostname.split(".").slice(-2).join(".");
  for (const name of document.cookie.split("; ").map(item => item.split("=")[0]).filter(item => /^_g(a|id|at|cl_au)(_|$)/.test(item)))
    for (const domain of ["", `; Domain=.${host}`]) document.cookie = `${name}=; Path=/; Max-Age=0${domain}`;
}
