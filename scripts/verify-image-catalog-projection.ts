// Claude (#286): synthetic checks for the pure image-catalog projection. Fictional metadata only.
import { MAX_ITEMS, MAX_QUERY_LENGTH, MAX_QUERY_TOKENS, projectCatalog, type CatalogItem } from "../lib/image-catalog-projection";

function assert(condition: boolean, message: string): asserts condition {
  if (!condition) throw new Error(message);
}
const item = (id: string, title: string, patch: Partial<CatalogItem> = {}): CatalogItem =>
  ({ id, title, category: "maps", tags: ["geography"], tier: "free", license: "public-domain", status: "active", origin: "curated", ...patch });
const catalog = [
  item("m2", "Map of Canaan", { tags: ["tribes", "land"] }),
  item("m1", "map of Canaan", { tier: "pro" }),
  item("t1", "Timeline of the Kings", { category: "timelines", tags: ["monarchy"] }),
  item("d1", "Tabernacle Diagram", { category: "diagrams", tier: "pro", tags: ["Temple", "Mishkan"] }),
  item("r1", "Retired Scroll", { category: "manuscripts", status: "retired" }),
];
const ok = (p: ReturnType<typeof projectCatalog>) => { assert(p.ok, "should be ok"); return p; };
const ids = (p: ReturnType<typeof projectCatalog>) => ok(p).choices.map(c => c.id).join();
const free = { entitlement: "free" }, pro = { entitlement: "pro" };

// Stable sort by title (case-insensitive), then id; retired never in new choices.
assert(ids(projectCatalog(catalog, {}, pro)) === "m1,m2,d1,t1", "sorted by folded title then id; retired excluded");
assert(ids(projectCatalog([...catalog].reverse(), {}, pro)) === "m1,m2,d1,t1", "input order does not matter");

// Search: title, category, tag; every token must match; case/width folded.
assert(ids(projectCatalog(catalog, { text: "canaan" }, pro)) === "m1,m2", "title match");
assert(ids(projectCatalog(catalog, { text: "TIMELINES" }, pro)) === "t1", "category match, case-insensitive");
assert(ids(projectCatalog(catalog, { text: "mishkan" }, pro)) === "d1", "tag match");
assert(ids(projectCatalog(catalog, { text: "canaan tribes" }, pro)) === "m2", "all tokens must match");
assert(ids(projectCatalog(catalog, { text: "canaan zebra" }, pro)) === "", "a missing token matches nothing");
assert(ids(projectCatalog(catalog, { text: "   " }, pro)) === "m1,m2,d1,t1", "blank text lists everything");
assert(ids(projectCatalog(catalog, { text: "ｃａｎａａｎ" }, pro)) === "m1,m2", "full-width text is folded");
assert(ids(projectCatalog([item("h1", "מפת כנען", { category: "מפות", tags: ["ארץ"] })], { text: "כנען" }, pro)) === "h1", "Hebrew matches untouched");
assert(ids(projectCatalog([item("g1", "Ἰωάννης Papyrus")], { text: "ἰωάννης" }, pro)) === "g1", "Greek matches untouched");
assert(ids(projectCatalog(catalog, { category: "Maps" }, pro)) === "m1,m2" && ids(projectCatalog(catalog, { category: "map" }, pro)) === "", "category filter is exact");
assert(ids(projectCatalog(catalog, { tier: "pro" }, pro)) === "m1,d1" && ids(projectCatalog(catalog, { tier: "free" }, pro)) === "m2,t1" && ids(projectCatalog(catalog, { tier: "all" }, pro)) === "m1,m2,d1,t1", "tier filter");

// Free and Pro rows both show; only eligible ones attach.
const asFree = ok(projectCatalog(catalog, {}, free)).choices;
assert(asFree.find(c => c.id === "m2")!.action === "attach" && asFree.find(c => c.id === "d1")!.action === "view-only" && asFree.find(c => c.id === "d1")!.lockedReason === "pro-required", "Free sees Pro rows as view-only");
assert(ok(projectCatalog(catalog, {}, pro)).choices.every(c => c.action === "attach" && c.lockedReason === undefined), "Pro can attach every active row");
for (const entitlement of [undefined, null, "", "PRO", "expired", "unknown", true, 1]) {
  const rows = ok(projectCatalog(catalog, {}, { entitlement })).choices;
  assert(rows.length === 4 && rows.every(c => c.action === "view-only" && c.lockedReason === "entitlement-unverified"), `unverified entitlement ${String(entitlement)} cannot attach anything`);
}
assert(ok(projectCatalog(catalog, {}, undefined as never)).choices.every(c => c.action === "view-only"), "a missing viewer is unverified");

// Existing authorized references are preserved: retired, Pro after downgrade, unknown.
const keep = ok(projectCatalog(catalog, {}, free, ["r1", "d1", "gone", "r1", "", 5]));
assert(keep.preservedReferenceIds.join() === "r1,d1,gone" && keep.unresolvedReferenceIds.join() === "gone", "references are preserved in order, deduped, unknowns reported not dropped");
assert(keep.existing.map(e => e.id).join() === "r1,d1" && keep.existing.every(e => e.canView === true), "retired and Pro references stay viewable");
assert(!keep.choices.some(c => c.id === "r1"), "a retired item is still excluded from new choices");
assert(keep.existing.find(e => e.id === "r1")!.status === "retired", "the retired status is shown on the existing row");
assert(ok(projectCatalog(catalog, { text: "nomatch" }, free, ["r1"])).existing.length === 1, "references survive any search");

// Fail closed on unknown license/tier/status/origin and private origin; duplicates are ambiguous.
const hostile = ok(projectCatalog([
  item("a", "A", { license: "mystery" }), item("b", "B", { license: undefined }), item("c", "C", { tier: "gold" }), item("d", "D", { tier: "PRO" }),
  item("e", "E", { status: "hidden" }), item("f", "F", { origin: "private" }), item("g", "G", { origin: "upload" }), item("h", "H", { origin: undefined }),
  item("dup", "One"), item("dup", "Two"), item("ok", "Fine"),
] as CatalogItem[], {}, pro, ["f", "a"]));
assert(hostile.choices.map(c => c.id).join() === "ok", "only the clean curated item is offered");
assert(hostile.excluded.map(e => `${e.id}:${e.reason}`).join() === "a:unknown-license,b:unknown-license,c:unknown-tier,d:unknown-tier,e:unknown-status,f:private-origin,g:unknown-origin,h:unknown-origin,dup:duplicate-id,dup:duplicate-id", "each exclusion has its own reason");
assert(hostile.existing.length === 0 && hostile.unresolvedReferenceIds.join() === "f,a", "private and unknown-license items are never shown, even when referenced, but the reference id is kept");
const malformed = ok(projectCatalog([null, {}, item("", "x"), item("i1", ""), item("i2", "T", { category: 5 }), item("i3", "T", { tags: "x" }), item("i4", "T", { tags: [1] }), item("i5", "T", { tags: Array(51).fill("t") }), item("i6", "T", { tags: [] })] as never, {}, pro));
assert(malformed.choices.map(c => c.id).join() === "i6" && malformed.excluded.filter(e => e.reason === "invalid-item").length === 8 && malformed.excluded[0].id === null, "malformed items are excluded and reported without throwing");

// Query and input validation.
for (const query of [{ text: 5 }, { text: "x".repeat(MAX_QUERY_LENGTH + 1) }, { category: "" }, { category: 3 }, { tier: "gold" }, { tier: "" }, { text: Array(MAX_QUERY_TOKENS + 1).fill("a").join(" ") }, null])
  assert(!projectCatalog(catalog, query as never, pro).ok, `invalid query ${JSON.stringify(query)}`);
assert(projectCatalog(catalog, { text: "x".repeat(MAX_QUERY_LENGTH) }, pro).ok && projectCatalog(catalog, { text: Array(MAX_QUERY_TOKENS).fill("a").join(" ") }, pro).ok, "queries at the limits are fine");
assert(JSON.stringify(projectCatalog("x" as never, {}, pro)) === '{"ok":false,"error":"invalid-items"}' && JSON.stringify(projectCatalog(Array(MAX_ITEMS + 1).fill(item("z", "z")), {}, pro)) === '{"ok":false,"error":"too-many-items"}', "item list limits");
assert(projectCatalog(Array.from({ length: MAX_ITEMS }, (_, i) => item(`i${i}`, `T${i}`)), {}, pro).ok, "exactly the item limit is fine");
assert(!projectCatalog(catalog, {}, pro, "r1" as never).ok, "references must be a list");

// Pure and deterministic; nothing but display fields leaves.
const frozen = Object.freeze(catalog.map(c => Object.freeze({ ...c, tags: Object.freeze([...(c.tags as string[])]) })));
assert(JSON.stringify(projectCatalog(frozen, { text: "map" }, free, Object.freeze(["r1"]))) === JSON.stringify(projectCatalog(frozen, { text: "map" }, free, ["r1"])), "deterministic on frozen input");
assert(!JSON.stringify(projectCatalog([{ ...item("s", "Secret"), license: "owned", sourceUrl: "https://x.example/private", bytes: "SECRETBYTES" }] as never, {}, pro)).includes("SECRETBYTES"), "undeclared fields never leave");
const padded = ok(projectCatalog([item("p1", "  Padded Title ", { category: " maps ", tags: [" a ", "b "] })], {}, pro)).choices[0];
assert(padded.title === "Padded Title" && padded.category === "maps" && padded.tags.join("|") === "a|b", "display fields are trimmed");
console.log("image catalog projection checks passed");
