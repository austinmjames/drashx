// Claude (#195): synthetic tests for the EPUB package-path and manifest-id planner.
import { posix } from "node:path";
import { EPUB_MAX_ITEMS, assertEpubPlan, isSafeEpubPath, isValidManifestId, planEpubPackage, type EpubContentItem } from "../lib/epub-package-paths";

function assert(condition: boolean, message: string): asserts condition {
  if (!condition) throw new Error(message);
}
function throws(fn: () => unknown): boolean {
  try { fn(); return false; } catch { return true; }
}

const items: EpubContentItem[] = [{ kind: "section" }, { kind: "section" }, { kind: "chapter" }, { kind: "chapter" }, { kind: "section" }];
const plan = planEpubPackage(items);
assert(plan.mimetypePath === "mimetype" && plan.containerPath === "META-INF/container.xml" && plan.packagePath === "EPUB/package.opf", "fixed container locations");
assert(plan.manifest.map(m => m.id).join() === "nav,css,s0001,s0002,c0003,c0004,s0005", "ordered ids: fixed first, then by position");
assert(plan.manifest[2].path === "EPUB/text/s0001.xhtml" && plan.manifest[2].href === "text/s0001.xhtml", "path and relative href");
assert(plan.manifest.filter(m => m.sourceIndex !== null).every((m, i) => m.sourceIndex === i), "source index follows input order");
assert(JSON.stringify(planEpubPackage(items)) === JSON.stringify(plan), "deterministic");
assert(JSON.stringify(planEpubPackage(items.map(i => ({ kind: i.kind })))) === JSON.stringify(plan), "only kind and order matter");

// Every id valid and unique, every path safe and unique when case-folded, every href inside the package.
const big = planEpubPackage(Array.from({ length: 12_345 }, (_, i) => ({ kind: i % 3 ? "chapter" : "section" }) as EpubContentItem));
assert(big.manifest.length === 12_347, "one entry per item plus nav and css");
assert(new Set(big.manifest.map(m => m.id)).size === big.manifest.length, "ids unique at scale");
assert(new Set(big.manifest.map(m => m.path.toLowerCase())).size === big.manifest.length, "paths unique when case-folded");
assert(big.manifest.every(m => isValidManifestId(m.id) && isSafeEpubPath(m.path)), "all ids and paths valid");
assert(big.manifest.every(m => posix.normalize(posix.join(posix.dirname(big.packagePath), m.href)) === m.path), "hrefs resolve to their paths inside EPUB/");
assert(big.manifest[2].id === "s00001" && big.manifest.at(-1)?.id.length === 6, "ordinal width grows so ids stay unique and sortable");
assert(planEpubPackage([]).manifest.length === 2 && planEpubPackage([]).manifest.every(m => m.sourceIndex === null), "empty book still has nav and css");

// Identifiers carry no data, only a prefix and digits.
assert(big.manifest.slice(2).every(m => /^[sc]\d{5}$/.test(m.id) && /^EPUB\/text\/[sc]\d{5}\.xhtml$/.test(m.path)), "ids and paths are kind plus ordinal only");
const smuggled = [{ kind: "chapter", title: "Génesis בראשית", projectId: 42, author: "Ada" }] as unknown as EpubContentItem[];
assert(!/Génesis|42|Ada|[^\x20-\x7e]/.test(JSON.stringify(planEpubPackage(smuggled))), "extra fields on input never reach the plan");

// Bad input is rejected, not guessed.
assert(throws(() => planEpubPackage([{ kind: "../x" } as unknown as EpubContentItem])), "unknown kind rejected");
assert(throws(() => planEpubPackage([{ kind: "__proto__" } as unknown as EpubContentItem])), "prototype keys rejected");
assert(throws(() => planEpubPackage([null as unknown as EpubContentItem])), "null item rejected");
assert(throws(() => planEpubPackage({ length: 1 } as unknown as EpubContentItem[])), "non-array rejected");
assert(throws(() => planEpubPackage(new Array(EPUB_MAX_ITEMS + 1).fill({ kind: "section" }))), "item cap enforced");

// Path validator: traversal, absolute, separators, reserved characters, Unicode, length.
for (const bad of ["../a", "a/../b", "./a", "a/./b", "/etc/passwd", "a//b", "", "a/", "a\\b", "C:/x", "a:b", "a*b", "a?b", "a<b", "a|b", 'a"b',
  "a\u0000b", "a\u001fb", "a\u007fb", "a\u0085b", "file.", "dir./a", "text/ב.xhtml", "text/é.xhtml", "text/a b.xhtml", " a", "a ", ".hidden", "-x", "x".repeat(256)]) {
  assert(!isSafeEpubPath(bad), `unsafe path accepted: ${JSON.stringify(bad)}`);
}
for (const good of ["mimetype", "META-INF/container.xml", "EPUB/text/c0001.xhtml", "EPUB/styles/book.css"]) assert(isSafeEpubPath(good), `safe path rejected: ${good}`);
assert(!isSafeEpubPath(undefined) && !isSafeEpubPath(5) && !isSafeEpubPath(null), "non-strings rejected");

// Manifest id validator: XML NCName (no leading digit, no colon, no spaces).
for (const bad of ["", "1a", "a b", "a:b", "-a", ".a", "a/b", "é", "x".repeat(65), undefined, 7]) assert(!isValidManifestId(bad), `bad id accepted: ${String(bad)}`);
for (const good of ["nav", "css", "s0001", "_x", "c-1.2"]) assert(isValidManifestId(good), `good id rejected: ${good}`);

// The plan assertion itself rejects hand-built bad manifests (the planner cannot produce them).
const entry = (id: string, path: string, href = path.replace(/^EPUB\//, "")) => ({ id, path, href, mediaType: "application/xhtml+xml", sourceIndex: null });
assertEpubPlan([entry("a", "EPUB/text/a.xhtml"), entry("b", "EPUB/text/b.xhtml")]);
assert(throws(() => assertEpubPlan([entry("a", "EPUB/text/a.xhtml"), entry("a", "EPUB/text/b.xhtml")])), "duplicate ids rejected");
assert(throws(() => assertEpubPlan([entry("a", "EPUB/text/a.xhtml"), entry("b", "EPUB/text/A.xhtml")])), "case-folded duplicate paths rejected");
assert(throws(() => assertEpubPlan([entry("a", "EPUB/text/../../x.xhtml")])), "traversal rejected");
assert(throws(() => assertEpubPlan([entry("a", "/EPUB/text/a.xhtml")])), "absolute path rejected");
assert(throws(() => assertEpubPlan([entry("a", "OTHER/a.xhtml")])), "path outside the package directory rejected");
assert(throws(() => assertEpubPlan([entry("a", "EPUB/text/a.xhtml", "text/b.xhtml")])), "href that does not match its path rejected");
assert(throws(() => assertEpubPlan([entry("1a", "EPUB/text/a.xhtml")])), "invalid id rejected");

console.log("epub package path checks passed");
