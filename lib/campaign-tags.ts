// Claude (#242): pure parser and normalizer for campaign URL tags against a supplied registry.
// No runtime wiring, storage, analytics events, redirects, cookies, network or consent changes.
// Consent is an explicit parameter; without it nothing is read from the URL. The URL is never
// modified or redirected, so navigation works the same with or without tags. Only canonical
// strings from the approved registry are ever returned, never raw input values.

export type CampaignEntry = {
  // The approved campaign code, matched exactly against utm_campaign.
  campaign: string;
  sources: readonly string[];
  mediums: readonly string[];
  contents?: readonly string[];
  terms?: readonly string[];
  // Approved campaign or partner codes only. Never personal referral ids.
  refs?: readonly string[];
  // Public page paths where this campaign may be attributed.
  paths: readonly string[];
  startsAtMs: number;
  endsAtMs: number;
  status: "active" | "paused" | "withdrawn";
};
export type CampaignTags = { campaign: string; source: string; medium: string; content?: string; term?: string; ref?: string };
export type CampaignReason =
  | "no-consent" | "invalid-input" | "query-too-long" | "private-path" | "path-not-approved" | "missing-field" | "duplicate-field" | "pii-like"
  | "unknown-campaign" | "not-active" | "expired" | "not-started" | "unknown-source" | "unknown-medium";
export type CampaignResult = { ok: true; tags: CampaignTags; omitted: string[] } | { ok: false; reason: CampaignReason };

export const MAX_QUERY_LENGTH = 2048;
export const MAX_PARAMS = 50;
export const MAX_REGISTRY_ENTRIES = 200;
export const MAX_LIST = 50;
// Paths that belong to signed-in users or the system. They are never attributed or approved.
export const PRIVATE_PREFIXES = ["/projects", "/profile", "/settings", "/account", "/api", "/auth", "/login", "/register", "/admin", "/messages"];

const SAFE = /^[a-z0-9][a-z0-9_-]{0,39}$/;
// Shapes that look like personal data even if they fit SAFE: long digit runs, uuids, hex tokens.
const PII_LIKE = /\d{7,}|^[0-9a-f]{8}-?[0-9a-f]{4}-?[0-9a-f]{4}-?[0-9a-f]{4}-?[0-9a-f]{12}$|^[0-9a-f]{24,}$/;
const text = (value: unknown): value is string => typeof value === "string";
const isPrivatePath = (path: string) => PRIVATE_PREFIXES.some(prefix => path === prefix || path.startsWith(prefix + "/"));

function normalizeValue(value: unknown): string | null {
  if (!text(value)) return null;
  const v = value.trim().toLowerCase();
  return SAFE.test(v) ? v : null;
}
function normalizePath(value: unknown): string | null {
  if (!text(value) || !value.startsWith("/") || value.includes("//") || value.length > 200) return null;
  const path = value.length > 1 && value.endsWith("/") ? value.slice(0, -1) : value;
  return path.split("/").slice(1).every(part => part === "" || /^[a-z0-9._~-]+$/i.test(part)) && !path.split("/").includes("..") ? path : null;
}
const list = (values: unknown, max = MAX_LIST): string[] | null => {
  if (!Array.isArray(values) || values.length > max) return null;
  const out = new Set<string>();
  for (const value of values) {
    const v = normalizeValue(value);
    if (!v || PII_LIKE.test(v)) return null;
    out.add(v);
  }
  return [...out];
};
const optionalList = (values: unknown) => values === undefined ? [] : list(values);

type Approved = { campaign: string; sources: string[]; mediums: string[]; contents: string[]; terms: string[]; refs: string[]; paths: string[]; startsAtMs: number; endsAtMs: number; status: CampaignEntry["status"] };

// Keep only well-formed entries. Anything malformed, private, personal-looking or ambiguous is dropped.
export function approvedCampaigns(registry: unknown): Approved[] {
  const raw = (registry as { campaigns?: unknown })?.campaigns;
  if (!Array.isArray(raw) || raw.length > MAX_REGISTRY_ENTRIES) return [];
  const entries: Approved[] = [];
  const duplicates = new Set<string>();
  const seen = new Set<string>();
  for (const item of raw as CampaignEntry[]) {
    const campaign = normalizeValue(item?.campaign);
    const sources = list(item?.sources), mediums = list(item?.mediums), contents = optionalList(item?.contents), terms = optionalList(item?.terms), refs = optionalList(item?.refs);
    const paths = Array.isArray(item?.paths) && item.paths.length <= MAX_LIST ? item.paths.map(normalizePath) : null;
    if (!campaign || PII_LIKE.test(campaign)) continue;
    if (seen.has(campaign)) duplicates.add(campaign);
    seen.add(campaign);
    if (!sources || !mediums || !contents || !terms || !refs || !paths || !sources.length || !mediums.length) continue;
    const publicPaths = paths.filter((p): p is string => p !== null && !isPrivatePath(p));
    if (!publicPaths.length || publicPaths.length !== paths.length) continue;
    if (!Number.isSafeInteger(item.startsAtMs) || !Number.isSafeInteger(item.endsAtMs) || item.startsAtMs >= item.endsAtMs || !["active", "paused", "withdrawn"].includes(item.status)) continue;
    entries.push({ campaign, sources, mediums, contents, terms, refs, paths: publicPaths, startsAtMs: item.startsAtMs, endsAtMs: item.endsAtMs, status: item.status });
  }
  // A repeated campaign code is ambiguous: neither copy is trusted.
  return entries.filter(entry => !duplicates.has(entry.campaign));
}

const fail = (reason: CampaignReason): CampaignResult => ({ ok: false, reason });

export function parseCampaignTags(input: { registry: unknown; path: unknown; search: unknown; consent: unknown; nowMs: unknown }): CampaignResult {
  // Without explicit consent nothing is read, stored or reported. The link still works as normal.
  if (input?.consent !== true) return fail("no-consent");
  if (!text(input.search) || !text(input.path) || typeof input.nowMs !== "number" || !Number.isSafeInteger(input.nowMs) || input.nowMs < 0) return fail("invalid-input");
  if (input.search.length > MAX_QUERY_LENGTH) return fail("query-too-long");
  const path = normalizePath(input.path);
  if (!path) return fail("invalid-input");
  if (isPrivatePath(path)) return fail("private-path");

  const found = new Map<string, string[]>();
  let params = 0;
  for (const [key, value] of new URLSearchParams(input.search.replace(/^\?/, ""))) {
    if (++params > MAX_PARAMS) return fail("query-too-long");
    // Only the exact lowercase campaign keys are ever looked up below; every other key is ignored unread.
    found.set(key, [...(found.get(key) ?? []), value]);
  }
  const read = (key: string, required: boolean, unknown: CampaignReason): { value: string | null; skip?: CampaignReason } => {
    const values = found.get(key);
    if (!values) return required ? { value: null, skip: "missing-field" } : { value: null };
    if (values.length > 1) return { value: null, skip: "duplicate-field" };
    const value = normalizeValue(values[0]);
    if (!value) return { value: null, skip: /\d{7,}|@|^[^\s]+\.[a-z]{2,}$/i.test(values[0]) ? "pii-like" : unknown };
    return PII_LIKE.test(value) ? { value: null, skip: "pii-like" } : { value };
  };

  const campaign = read("utm_campaign", true, "unknown-campaign");
  if (campaign.skip) return fail(campaign.skip);
  const entry = approvedCampaigns(input.registry).find(e => e.campaign === campaign.value);
  if (!entry) return fail("unknown-campaign");
  if (entry.status !== "active") return fail("not-active");
  if (input.nowMs < entry.startsAtMs) return fail("not-started");
  if (input.nowMs >= entry.endsAtMs) return fail("expired");
  if (!entry.paths.includes(path)) return fail("path-not-approved");

  const source = read("utm_source", true, "unknown-source");
  if (source.skip) return fail(source.skip);
  if (!entry.sources.includes(source.value!)) return fail("unknown-source");
  const medium = read("utm_medium", true, "unknown-medium");
  if (medium.skip) return fail(medium.skip);
  if (!entry.mediums.includes(medium.value!)) return fail("unknown-medium");

  const tags: CampaignTags = { campaign: entry.campaign, source: source.value!, medium: medium.value! };
  const omitted: string[] = [];
  for (const [key, field, approved] of [["utm_content", "content", entry.contents], ["utm_term", "term", entry.terms], ["ref", "ref", entry.refs]] as const) {
    const result = read(key, false, "unknown-source");
    if (result.value && approved.includes(result.value)) tags[field] = result.value;
    else if (found.has(key)) omitted.push(key);
  }
  return { ok: true, tags, omitted };
}

// The one canonical link query for validated tags, so every shared link follows one naming convention.
export function buildCampaignQuery(tags: CampaignTags): string {
  const pairs: [string, string | undefined][] = [["utm_source", tags.source], ["utm_medium", tags.medium], ["utm_campaign", tags.campaign], ["utm_content", tags.content], ["utm_term", tags.term], ["ref", tags.ref]];
  return pairs.filter((pair): pair is [string, string] => pair[1] !== undefined).map(([key, value]) => `${key}=${value}`).join("&");
}
