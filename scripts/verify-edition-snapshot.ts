// Claude (#201): synthetic tests for the edition-metadata snapshot contract.
import { MAX_EDITION_NUMBER, createEditionSnapshot, editionSnapshotChanges, editionSnapshotJson, type EditionManifest } from "../lib/edition-snapshot";
import { EXPORT_FIELDS } from "../lib/project-export-options";

function assert(condition: boolean, message: string): asserts condition {
  if (!condition) throw new Error(message);
}
const j = (value: unknown) => JSON.stringify(value);
const manifest = (over: Record<string, unknown> = {}): EditionManifest => ({
  editionNumber: 2,
  metadata: { title: "Synthetic Chumash", subtitle: "A Test Edition", author: "A. Writer", year: "2026", isbn: "000-0-00-000000-0" },
  printable: ["title", "subtitle", "author", "year"],
  ...over,
}) as EditionManifest;
const codes = (m: unknown) => createEditionSnapshot(m).issues.map(i => i.code + (i.field ? `:${i.field}` : "")).join();

// A good manifest yields a frozen snapshot, in contract order, with unprintable fields withheld.
const ok = createEditionSnapshot(manifest());
assert(ok.ok && ok.snapshot !== null && !ok.issues.length, "valid manifest passes");
assert(j(ok.snapshot) === j({ editionNumber: 2, metadata: [["title", "Synthetic Chumash"], ["subtitle", "A Test Edition"], ["author", "A. Writer"], ["year", "2026"]] }), "ordered printable metadata only");
assert(ok.withheld === 1 && !j(ok.snapshot).includes("000-0-00"), "the unprintable isbn is withheld, not carried");
assert(Object.isFrozen(ok.snapshot) && Object.isFrozen(ok.snapshot.metadata) && Object.isFrozen(ok.snapshot.metadata[0]), "snapshot is deeply frozen");

// Order comes from the contract, not from the input.
const shuffled = createEditionSnapshot(manifest({ metadata: { year: "2026", author: "A. Writer", title: "Synthetic Chumash", subtitle: "A Test Edition" }, printable: ["year", "author", "subtitle", "title"] }));
assert(j(shuffled.snapshot) === j(ok.snapshot) && editionSnapshotJson(shuffled.snapshot!) === editionSnapshotJson(ok.snapshot!), "input order does not change the snapshot");
assert(j(ok.snapshot!.metadata.map(([k]) => k)) === j(EXPORT_FIELDS.filter(f => ["title", "subtitle", "author", "year"].includes(f))), "follows EXPORT_FIELDS order");
assert(editionSnapshotJson(ok.snapshot!) === editionSnapshotJson(createEditionSnapshot(manifest()).snapshot!), "deterministic");

// Edition number boundaries.
for (const n of [1, 2, 100, MAX_EDITION_NUMBER]) assert(createEditionSnapshot(manifest({ editionNumber: n })).ok, `edition ${n} valid`);
for (const n of [0, -1, MAX_EDITION_NUMBER + 1, 1.5, NaN, Infinity, "2", null, undefined]) assert(codes(manifest({ editionNumber: n })) === "invalid-edition-number", `edition ${String(n)} rejected`);

// Printable list: explicit, known, no duplicates.
assert(codes(manifest({ printable: "title" })) === "invalid-printable", "printable must be a list");
assert(codes(manifest({ printable: ["title", "authorId"] })) === "unknown-printable-field", "unknown printable field");
assert(codes(manifest({ printable: ["title", "title"] })) === "duplicate-printable-field:title", "duplicate printable field");
assert(codes(manifest({ printable: ["title", 7] })) === "unknown-printable-field", "non-string printable entry");
assert(codes(manifest({ printable: [] })) === "missing-title:title" && createEditionSnapshot(manifest({ printable: [] })).withheld === 5, "nothing printable means no title, and everything withheld");

// Private or unknown data is refused, not silently carried.
assert(codes(manifest({ metadata: { title: "T", authorId: "user-123" }, printable: ["title"] })) === "unknown-metadata-field", "author ids refused");
assert(codes(manifest({ metadata: { title: "T", body: "manuscript text", note: "private" }, printable: ["title"] })) === "unknown-metadata-field", "content refused");
const refused = createEditionSnapshot(manifest({ metadata: { title: "T", authorId: "user-123" }, printable: ["title"] }));
assert(refused.snapshot === null && !j(refused).includes("user-123"), "refusal leaks nothing and gives no snapshot");

// Values: strings only, trimmed, blank dropped, Unicode preserved exactly.
const hebrew = "בְּרֵאשִׁ֖ית \u200fחומש\u200f";
const uni = createEditionSnapshot(manifest({ metadata: { title: `  ${hebrew}  `, subtitle: "   ", author: "Ἐν ἀρχῇ" }, printable: ["title", "subtitle", "author"] }));
assert(uni.ok && j(uni.snapshot!.metadata) === j([["title", hebrew], ["author", "Ἐν ἀρχῇ"]]), "Hebrew and Greek kept exactly; blank field dropped");
assert(codes(manifest({ metadata: { title: 5 }, printable: ["title"] })) === "invalid-value:title", "non-string value");
assert(codes(manifest({ metadata: { title: "a\u0000b" }, printable: ["title"] })) === "control-characters:title", "control character");
assert(createEditionSnapshot(manifest({ metadata: { title: "x".repeat(250) }, printable: ["title"] })).ok && codes(manifest({ metadata: { title: "x".repeat(251) }, printable: ["title"] })) === "too-long:title", "250 limit");
assert(createEditionSnapshot(manifest({ metadata: { title: "T", rights: "r".repeat(2000) }, printable: ["title", "rights"] })).ok && codes(manifest({ metadata: { title: "T", rights: "r".repeat(2001) }, printable: ["title", "rights"] })) === "too-long:rights", "rights allows 2000");
assert(codes(manifest({ metadata: { subtitle: "S" }, printable: ["subtitle"] })) === "missing-title:title" && codes(manifest({ metadata: { title: "  " }, printable: ["title"] })) === "missing-title:title", "title is required");
assert(codes(manifest({ metadata: { title: 5 }, printable: ["title"] })) !== "missing-title:title", "a bad title is reported once, not also as missing");

// Bad shapes.
for (const bad of [null, undefined, 5, "x", []]) assert(codes(bad) === "invalid-manifest", `bad manifest ${String(bad)}`);
assert(codes({ editionNumber: 1, printable: ["title"] }) === "invalid-manifest", "missing metadata");
assert(createEditionSnapshot(null).snapshot === null && createEditionSnapshot(null).withheld === 0, "failure has no snapshot");
assert(codes(manifest({ metadata: { __proto__: null, title: "T" }, printable: ["title"] })) === "", "prototype tricks are harmless");

// Changes between editions.
const v3 = createEditionSnapshot(manifest({ editionNumber: 3, metadata: { title: "Synthetic Chumash", subtitle: "Revised", author: "A. Writer" }, printable: ["title", "subtitle", "author"] })).snapshot!;
const diff = editionSnapshotChanges(ok.snapshot!, v3);
assert(diff.numberChanged && j(diff.fields) === j(["subtitle", "year"]), "changed and removed fields reported in order");
assert(!editionSnapshotChanges(ok.snapshot!, ok.snapshot!).numberChanged && editionSnapshotChanges(ok.snapshot!, ok.snapshot!).fields.length === 0, "identical snapshots have no changes");

// Inputs are never mutated and a later edit to the manifest cannot alter an existing snapshot.
const m = manifest();
const snap = createEditionSnapshot(m).snapshot!;
(m.metadata as Record<string, string>).title = "Changed afterwards";
assert(snap.metadata[0][1] === "Synthetic Chumash", "snapshot is independent of the manifest");
createEditionSnapshot(Object.freeze({ ...manifest(), metadata: Object.freeze({ title: "T" }), printable: Object.freeze(["title"]) }));

console.log("edition snapshot checks passed");
