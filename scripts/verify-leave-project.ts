// Claude (#278): helpers behind the Leave project flow.
import assert from "node:assert/strict";
import {
  OWNER_LEAVE_MESSAGE,
  leaveErrorMessage,
  leaveRemoveWorkEnabled,
  parseLeaveMode,
  parseLeavePreview,
} from "../lib/leave-project";

// Only the two explicit modes parse; anything else is rejected, never defaulted to removal.
assert.equal(parseLeaveMode("keep"), "keep");
assert.equal(parseLeaveMode("remove"), "remove");
for (const bad of [null, undefined, "", "REMOVE", "delete", 1, {}]) assert.equal(parseLeaveMode(bad), null);

// Removing work is off unless explicitly enabled (#281 gate).
assert.equal(leaveRemoveWorkEnabled({}), false);
assert.equal(leaveRemoveWorkEnabled({ DRASHX_ENABLE_LEAVE_REMOVE_WORK: "0" }), false);
assert.equal(leaveRemoveWorkEnabled({ DRASHX_ENABLE_LEAVE_REMOVE_WORK: "true" }), false);
assert.equal(leaveRemoveWorkEnabled({ DRASHX_ENABLE_LEAVE_REMOVE_WORK: "1" }), true);

// Error codes map to messages; unknown and prototype names never leak a non-string.
assert.equal(leaveErrorMessage("owner"), OWNER_LEAVE_MESSAGE);
for (const bad of ["constructor", "toString", "__proto__", "nope", undefined, 5, ["owner"]]) {
  assert.equal(leaveErrorMessage(bad), undefined);
}

// The dry-run result must be complete and made of non-negative integers.
const good = {
  replies_removed: 1, commentaries_removed: 2, commentaries_placeholdered: 3,
  intro_notes_removed: 4, intro_notes_placeholdered: 5, translations_not_removed: 6,
};
assert.deepEqual(parseLeavePreview(good), {
  repliesRemoved: 1, commentariesRemoved: 2, commentariesPlaceholdered: 3,
  introNotesRemoved: 4, introNotesPlaceholdered: 5, translationsNotRemoved: 6,
});
assert.equal(parseLeavePreview(null), null);
assert.equal(parseLeavePreview({ ...good, replies_removed: -1 }), null);
assert.equal(parseLeavePreview({ ...good, replies_removed: "1" }), null);
assert.equal(parseLeavePreview({ ...good, translations_not_removed: undefined }), null);

console.log("Leave project helpers verified.");
