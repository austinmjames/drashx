// Claude (#278): helpers behind the Leave project flow.
import assert from "node:assert/strict";
import { OWNER_LEAVE_MESSAGE, leaveErrorMessage } from "../lib/leave-project";

assert.equal(leaveErrorMessage("owner"), OWNER_LEAVE_MESSAGE);
assert.ok(leaveErrorMessage("failed"));
// Unknown and prototype names never leak a non-string into the page.
for (const bad of ["constructor", "toString", "__proto__", "nope", "confirm", undefined, 5, ["owner"]]) {
  assert.equal(leaveErrorMessage(bad), undefined);
}

console.log("Leave project helpers verified.");
