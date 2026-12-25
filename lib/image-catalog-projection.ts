// Claude (#286): pure projection of curated image-catalog search results for the Attach image dialog.
// Works on supplied, fictional, already rights-cleared metadata. It sources no data, infers no
// rights, checks no entitlement service, attaches nothing and touches no storage or export.
// Anything unknown or malformed fails closed. Private uploads never appear here, and references
// an article already holds are always preserved, retired or not.

export const CATALOG_LICENSES = ["owned", "public-domain", "licensed"] as const;
export const CATALOG_TIERS = ["free", "pro"] as const;
export const CATALOG_STATUSES = ["active", "retired"] as const;
export const MAX_ITEMS = 5000;
export const MAX_QUERY_LENGTH = 200;
export const MAX_QUERY_TOKENS = 8;

export type CatalogItem = {
  id: unknown; title: unknown; category: unknown; tags: unknown;
  tier: unknown; license: unknown; status: unknown;
  // "curated" is the shared catalog. Private project uploads must never be mixed in.
  origin: unknown;
};
export type CatalogQuery = { text?: unknown; category?: unknown; tier?: unknown };
// "free" and "pro" must come from the verified per-author entitlement; anything else is unverified.
export type CatalogViewer = { entitlement: unknown };

export type ExcludedReason = "invalid-item" | "duplicate-id" | "unknown-license" | "unknown-tier" | "unknown-status" | "unknown-origin" | "private-origin";
export type ChoiceRow = {
  id: string; title: string; category: string; tags: string[]; tier: "free" | "pro";
  // "attach" is eligible now. "view-only" can be seen but not attached.
  action: "attach" | "view-only"; lockedReason?: "pro-required" | "entitlement-unverified";
};
export type ExistingRow = { id: string; title: string; category: string; tier: "free" | "pro"; status: "active" | "retired"; canView: true };
export type CatalogProjection =
  | { ok: false; error: "invalid-query" | "invalid-items" | "too-many-items" }
  | {
    ok: true; choices: ChoiceRow[]; existing: ExistingRow[];
    preservedReferenceIds: string[]; unresolvedReferenceIds: string[];
    excluded: { id: string | null; reason: ExcludedReason }[];
  };

const text = (value: unknown): value is string => typeof value === "string" && value.trim().length > 0;
const fold = (value: string) => value.normalize("NFKC").trim().toLowerCase();
const compare = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);
const oneOf = <T extends string>(list: readonly T[], value: unknown): value is T => list.includes(value as T);

type Good = { id: string; title: string; category: string; tags: string[]; tier: "free" | "pro"; status: "active" | "retired" };

function accept(item: CatalogItem): Good | ExcludedReason {
  if (!item || typeof item !== "object" || !text(item.id) || !text(item.title) || !text(item.category) || !Array.isArray(item.tags) || item.tags.length > 50 || !item.tags.every(text)) return "invalid-item";
  if (item.origin === "private") return "private-origin";
  if (item.origin !== "curated") return "unknown-origin";
  if (!oneOf(CATALOG_LICENSES, item.license)) return "unknown-license";
  if (!oneOf(CATALOG_TIERS, item.tier)) return "unknown-tier";
  if (!oneOf(CATALOG_STATUSES, item.status)) return "unknown-status";
  return { id: item.id, title: item.title.trim(), category: item.category.trim(), tags: (item.tags as string[]).map(tag => tag.trim()), tier: item.tier, status: item.status };
}

// `existingReferences` are ids already attached to the article and already authorized.
export function projectCatalog(items: readonly CatalogItem[], query: CatalogQuery, viewer: CatalogViewer, existingReferences: readonly unknown[] = []): CatalogProjection {
  if (!Array.isArray(items)) return { ok: false, error: "invalid-items" };
  if (items.length > MAX_ITEMS) return { ok: false, error: "too-many-items" };
  const q = query ?? {};
  const raw = q.text ?? "";
  if (!query || typeof query !== "object" || !Array.isArray(existingReferences) || typeof raw !== "string" || raw.length > MAX_QUERY_LENGTH
    || (q.category !== undefined && !text(q.category)) || (q.tier !== undefined && q.tier !== "all" && !oneOf(CATALOG_TIERS, q.tier))) return { ok: false, error: "invalid-query" };
  const tokens = fold(raw).split(/\s+/).filter(Boolean);
  if (tokens.length > MAX_QUERY_TOKENS) return { ok: false, error: "invalid-query" };

  const verified = viewer?.entitlement === "free" || viewer?.entitlement === "pro" ? viewer.entitlement : null;
  const excluded: { id: string | null; reason: ExcludedReason }[] = [];
  const counts = new Map<string, number>();
  for (const item of items) if (item && text(item.id)) counts.set(item.id, (counts.get(item.id) ?? 0) + 1);
  const good: Good[] = [];
  for (const item of items) {
    const id = item && text(item.id) ? item.id : null;
    // A repeated id is ambiguous, so no copy is trusted.
    if (id && counts.get(id)! > 1) { excluded.push({ id, reason: "duplicate-id" }); continue; }
    const result = accept(item);
    if (typeof result === "string") excluded.push({ id, reason: result }); else good.push(result);
  }

  const preserved = [...new Set(existingReferences.filter(text))];
  const referenced = new Set(preserved);
  const category = q.category === undefined ? null : fold(q.category as string);
  const rows = (list: Good[]) => [...list].sort((a, b) => compare(fold(a.title), fold(b.title)) || compare(a.id, b.id));

  const choices: ChoiceRow[] = rows(good.filter(item => {
    if (item.status !== "active") return false;
    if (category !== null && fold(item.category) !== category) return false;
    if (q.tier === "free" || q.tier === "pro") if (item.tier !== q.tier) return false;
    const haystack = fold([item.title, item.category, ...item.tags].join("\n"));
    return tokens.every(token => haystack.includes(token));
  })).map(item => {
    const locked = verified === null ? "entitlement-unverified" : item.tier === "pro" && verified !== "pro" ? "pro-required" : null;
    return { id: item.id, title: item.title, category: item.category, tags: item.tags, tier: item.tier, action: locked ? "view-only" : "attach", ...(locked ? { lockedReason: locked } : {}) };
  });
  const existing: ExistingRow[] = rows(good.filter(item => referenced.has(item.id))).map(item => ({ id: item.id, title: item.title, category: item.category, tier: item.tier, status: item.status, canView: true }));
  const known = new Set(existing.map(row => row.id));
  return { ok: true, choices, existing, preservedReferenceIds: preserved, unresolvedReferenceIds: preserved.filter(id => !known.has(id)), excluded };
}
