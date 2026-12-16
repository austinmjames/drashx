import assert from "node:assert/strict";
import { commentaryGaps, parseCommentaryPlacement, placementLabel } from "../lib/commentary-placement";
assert.deepEqual(commentaryGaps([]), [{ previous: null, next: null }]);
assert.deepEqual(commentaryGaps([11, 22]), [{ previous: null, next: 11 }, { previous: 11, next: 22 }, { previous: 22, next: null }]);
assert.deepEqual(commentaryGaps([22, 11])[1], { previous: 22, next: 11 });
assert.equal(placementLabel(1, 2), "Add commentary between notes 1 and 2");
const form = new FormData();
assert.equal(parseCommentaryPlacement(form), null);
form.set("previous", ""); form.set("next", "");
assert.deepEqual(parseCommentaryPlacement(form), { previous: null, next: null });
form.set("previous", "11"); form.set("next", "22");
assert.deepEqual(parseCommentaryPlacement(form), { previous: 11, next: 22 });
for (const invalid of ["11", "-12", "1.5", "1e2", "9999999999999999"]) {
  form.set("next", invalid);
  assert.equal(parseCommentaryPlacement(form), null);
}
console.log("Commentary placement positions and strict server form parsing verified.");
