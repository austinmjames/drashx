import assert from "node:assert/strict";
import { CLEANUP_KEYS, cleanupOptions, cleanupSummary, parseCleanupCounts } from "../lib/member-cleanup";
const counts = { commentary: 2, commentary_placeholders: 1, commentary_skipped: 1, replies: 1, translations: 0, translations_skipped: 3 };
assert.deepEqual(parseCleanupCounts({ ...counts, extra: 1 }), counts);
for (const key of CLEANUP_KEYS) { assert.equal(parseCleanupCounts({ ...counts, [key]: -1 }), null); assert.equal(parseCleanupCounts({ ...counts, [key]: undefined }), null); }
assert.equal(parseCleanupCounts(null), null);
const [notes, replies, edits] = cleanupOptions(counts);
assert.equal(notes.label, "Delete 2 commentary notes");
assert.equal(notes.detail, "1 note with other people’s replies will say “This commentary was removed.” 1 note edited by someone else stays.");
assert.equal(replies.label, "Delete 1 reply");
assert.equal(edits.available, false);
// The final confirmation lists exactly what was ticked and nothing that has no effect.
assert.deepEqual(cleanupSummary(counts, { commentary: false, replies: false, translations: false }), []);
assert.deepEqual(cleanupSummary(counts, { commentary: true, replies: false, translations: true }), ["Delete 2 commentary notes"]);
console.log("Member cleanup: counts, wording and confirmation passed.");
