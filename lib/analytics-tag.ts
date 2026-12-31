import { analyticsVisitPattern } from "./analytics-privacy";

/** The site's Google Analytics stream. It is public by design. */
export const ga4MeasurementId = "G-95391PP058";
export type AnalyticsPage = { title: string; path: string };

// Each entry is a kind of page. The real address, book, project, person and search words are never sent.
const pages: readonly (readonly [RegExp, string, string])[] = [
  [/^\/$/, "Home", "/"],
  [/^\/read(\/|$)/, "Public Reader", "/read"],
  [/^\/browse(\/|$)/, "Browse", "/browse"],
  [/^\/search(\/|$)/, "Search", "/search"],
  [/^\/(?:library|research\/resources)$/, "Resources", "/research/resources"],
  [/^\/for\/(authors|readers|translators)$/, "About", "/about"],
  [/^\/people\//, "Public profile", "/people"],
  [/^\/published-(projects|works)\//, "Published work", "/published"],
  [/^\/help(\/|$)/, "User Guide", "/help"],
  [/^\/changelog(\/|$)/, "Changelog", "/changelog"],
  [/^\/pricing$/, "Pricing", "/pricing"],
  [/^\/legal\/(?!accept)/, "Legal", "/legal"],
  [/^\/login$/, "Log in", "/login"],
  [/^\/register$/, "Register", "/register"],
  [/^\/projects$/, "Projects", "/projects"],
  [/^\/projects\/new$/, "New project", "/projects/new"],
  [/^\/projects\/(?!new$|import$)[^/]+$/, "Project", "/projects/project"],
  [/^\/projects\/[^/]+\/(commentary|english|sections)\//, "Editor", "/projects/editor"],
  [/^\/projects\/[^/]+\/export$/, "Export", "/projects/export"],
  [/^\/projects\/[^/]+\/articles$/, "Articles", "/projects/articles"],
  [/^\/projects\/[^/]+\/maps(\/|$)/, "Project maps", "/projects/tools/maps"],
  [/^\/projects\/[^/]+\/timelines(\/|$)/, "Project timelines", "/projects/tools/timelines"],
  [/^\/projects\/[^/]+\/find-replace(\/|$)/, "Find and replace", "/projects/tools/find-replace"],
  [/^\/projects\/[^/]+\/tools(\/|$)/, "Project tools", "/projects/tools"],
  [/^\/research\/maps-timelines(\/|$)/, "Maps and timelines", "/research/maps-timelines"],
  [/^\/research\/maps(\/|$)/, "Maps", "/research/maps"],
  [/^\/research\/timeline(\/|$)/, "Timelines", "/research/timeline"],
  [/^\/research\/panels(\/|$)/, "Two passages", "/research/panels"],
  [/^\/research\/passages(\/|$)/, "Related passages", "/research/passages"],
  [/^\/research\/people-places(\/|$)/, "People and places", "/research/people-places"],
  [/^\/research\/family-tree(\/|$)/, "Family tree", "/research/family-tree"],
  [/^\/research\/topics(\/|$)/, "Topics", "/research/topics"],
  [/^\/research\/measures(\/|$)/, "Weights, money and calendar", "/research/measures"],
  [/^\/research\/words(\/|$)/, "Strong's concordance", "/research/words"],
  [/^\/research(\/|$)/, "Research", "/research"],
  [/^\/review(\/|$)/, "Notifications", "/review"],
];

/** Null for every page not listed above, such as invitations, sign-in links, recovery, messages, settings and admin: nothing is loaded or counted there. */
export function analyticsPage(pathname: string): AnalyticsPage | null {
  const found = pages.find(([match]) => match.test(pathname));
  return found ? { title: found[1], path: found[2] } : null;
}

// Only names listed here are ever sent. A link or site could otherwise carry a person, a congregation or a belief.
const sites: Record<string, readonly string[]> = {
  google: ["google.com"], bing: ["bing.com"], duckduckgo: ["duckduckgo.com"], yahoo: ["yahoo.com"], facebook: ["facebook.com"], instagram: ["instagram.com"], threads: ["threads.net", "threads.com"],
  x: ["x.com", "twitter.com", "t.co"], bluesky: ["bsky.app"], linkedin: ["linkedin.com"], reddit: ["reddit.com"], youtube: ["youtube.com", "youtu.be"], tiktok: ["tiktok.com"], pinterest: ["pinterest.com"], producthunt: ["producthunt.com"],
};
const campaignValues: Record<string, readonly string[]> = {
  utm_source: [...Object.keys(sites), "newsletter", "drashx"],
  utm_medium: ["email", "social", "share", "referral", "organic", "video", "cpc"],
  utm_campaign: ["launch", "share", "newsletter", "changelog"],
};

/** Campaign tags from the first address, only when source, medium and campaign are ones we use. */
export function campaignQuery(search: string) {
  const kept = new URLSearchParams(), given = new URLSearchParams(search.slice(0, 2048));
  for (const [key, allowed] of Object.entries(campaignValues)) {
    const value = given.get(key)?.trim().toLowerCase();
    if (value && allowed.includes(value)) kept.set(key, value);
  }
  const query = kept.toString();
  return query && `?${query}`;
}

/** The well-known site that linked here. Any other site is left out. */
export function referringSite(referrer: string) {
  try {
    const host = new URL(referrer).hostname, found = Object.values(sites).flat().find(site => host === site || host.endsWith(`.${site}`));
    return found ? `https://${found}/` : "";
  } catch { return ""; }
}

export type AnalyticsEvent = "sign_up" | "login" | "project_created" | "export_started" | "share" | "search_used";

/** What Google may store. Advertising storage, which Google signals needs, only after "Allow all". Personalized ads stay off always: a reader's interest in scripture must never choose their ads. ad_user_data stays off too, so Google's tag cannot collect an email or phone number typed on a page. */
export const consentFor = (signals: boolean) => ({ analytics_storage: "granted", ad_storage: signals ? "granted" : "denied", ad_user_data: "denied", ad_personalization: "denied" }) as const;
const deniedConsent = { analytics_storage: "denied", ad_storage: "denied", ad_user_data: "denied", ad_personalization: "denied" } as const;

type TagWindow = Window & { dataLayer?: unknown[]; gtag?: (...args: unknown[]) => void; [disabled: `ga-disable-${string}`]: boolean | undefined };
let running = false, ready = false, consent: "all" | "basic" | "none" = "none";
const waiting: unknown[][] = [];
const tag = () => (window as unknown as TagWindow).gtag;
const silence = (off: boolean) => { (window as unknown as TagWindow)[`ga-disable-${ga4MeasurementId}`] = off; };
const send = (...args: unknown[]) => { if (ready) tag()?.(...args); else waiting.push(args); };
function resume() {
  if (!ready || !running) return;
  silence(false);
  for (const args of waiting.splice(0)) tag()?.(...args);
}

const adCookies = /^(_gcl_|_gac_|FPGCL)/, allCookies = /^(_ga(_|$)|_gid$|_gat|_gcl_|_gac_|FPGCL|FPID|FPLC)/;
function clearCookies(which: RegExp) {
  const host = location.hostname.split(".").slice(-2).join(".");
  for (const name of document.cookie.split("; ").map(item => item.split("=")[0]).filter(item => which.test(item)))
    for (const domain of ["", `; Domain=.${host}`]) document.cookie = `${name}=; Path=/; Max-Age=0${domain}`;
}

const googleHosts = /^https:\/\/(?:[\w-]+\.)*(?:google-analytics\.com|analytics\.google\.com|doubleclick\.net|googletagmanager\.com|google\.com)\//;
let unblock: (() => void) | null = null;
const tagTimings = /^https:\/\/www\.googletagmanager\.com\/(?!gtag\/)/;
/** On a few random visits Google's script times itself and reports it through a hidden image, wherever the visitor is by then.
 * That report is refused always, and any other image to Google while it is blocked. */
function guardImages() {
  const { Image } = window;
  window.Image = function (width?: number, height?: number) {
    const image = new Image(width, height);
    Object.defineProperty(image, "src", {
      configurable: true, get: () => image.getAttribute("src") ?? "",
      set: value => { if (!tagTimings.test(String(value)) && !(unblock && googleHosts.test(String(value)))) image.setAttribute("src", value); },
    });
    return image;
  } as unknown as typeof window.Image;
}
/** Google's script holds an event for up to five seconds and sends it even after being told to stop. After "No thanks" nothing more may leave. */
function blockGoogle() {
  if (unblock) return;
  const { fetch } = window, beacon = navigator.sendBeacon;
  const refused = (target: unknown) => googleHosts.test(target instanceof Request ? target.url : String(target));
  const blockedFetch: typeof fetch = (target, init) => refused(target) ? Promise.resolve(new Response(null, { status: 204 })) : fetch.call(window, target, init);
  window.fetch = blockedFetch;
  navigator.sendBeacon = (target, data) => refused(target) || beacon.call(navigator, target, data);
  unblock = () => { if (window.fetch === blockedFetch) window.fetch = fetch; navigator.sendBeacon = beacon; unblock = null; };
}

/** Loads Google's tag once, after a yes, or tells it the page, answer or account changed. Nothing is requested from Google before this runs. */
export function startAnalytics({ visitor, member, address, signals }: { visitor: string | null; member: string | null; address: PageAddress; signals: boolean }) {
  const page = window as unknown as TagWindow, first = !page.gtag;
  // null clears the last account after signing out or switching.
  const who = { ...(visitor && analyticsVisitPattern.test(visitor) ? { client_id: visitor } : {}), user_id: member, allow_google_signals: signals, allow_ad_personalization_signals: false };
  const next = signals ? "all" : "basic", changed = consent !== next;
  running = true;
  consent = next;
  unblock?.();
  if (!first) {
    // Consent and identity never wait: a slow script must find the latest answer, not the one it was asked for with.
    if (changed) page.gtag!("consent", "update", consentFor(signals));
    page.gtag!("set", who);
    if (!signals) clearCookies(adCookies);
    send("set", address);
    resume();
    return;
  }
  // Google's script counts the page by itself as it loads, with the real address and whatever config says. It stays
  // silent until it has read everything below, and only then sends what is waiting.
  silence(true);
  guardImages();
  page.dataLayer = [];
  // Google's tag reads the arguments object itself, so this cannot be an array.
  page.gtag = function () { page.dataLayer!.push(arguments); }; // eslint-disable-line prefer-rest-params
  page.gtag("consent", "default", consentFor(signals));
  page.gtag("js", new Date());
  page.gtag("set", { ...who, ...address });
  page.gtag("config", ga4MeasurementId, { send_page_view: false, cookie_expires: 395 * 24 * 60 * 60, cookie_flags: "SameSite=Lax;Secure" });
  page.gtag("event", "ready", { event_callback: () => { ready = true; resume(); } });
  const script = document.createElement("script");
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtag/js?id=${ga4MeasurementId}`;
  document.head.append(script);
}

/** Silences the tag on a page that must not be counted, such as an invitation. The choice and cookies stay. */
export function pauseAnalytics() {
  silence(true);
  running = false;
}

export type PageAddress = { page_location: string; page_title: string; page_referrer: string };
/** The general address every hit carries in place of the real one. */
export const pageAddress = (page: AnalyticsPage, query = "", referrer = ""): PageAddress => ({ page_location: `https://www.drashx.com${page.path}${query}`, page_title: page.title, page_referrer: referrer });

export function countPage(member: boolean) {
  send("set", "user_properties", { member: member ? "yes" : "no" });
  send("event", "page_view");
}

/** Counts that something happened, never what it was about. Does nothing while analytics is off. */
export function countEvent(name: AnalyticsEvent) { if (running) send("event", name); }

/** Stops at once and removes what Google's tag stored here. */
export function stopAnalytics() {
  pauseAnalytics();
  waiting.length = 0;
  if (tag()) blockGoogle();
  if (tag() && consent !== "none") { consent = "none"; tag()?.("consent", "update", deniedConsent); }
  clearCookies(allCookies);
}
