// Claude (#160): synthetic tests for the editorial review transition helper.
import { MAX_REVISION, REVIEW_STATES, availableReviewActions, transitionReview, type ReviewAction, type ReviewCapability, type ReviewState } from "../lib/review-transitions";

function assert(condition: boolean, message: string): asserts condition {
  if (!condition) throw new Error(message);
}
const j = (value: unknown) => JSON.stringify(value);
const rec = (state: ReviewState, revision = 3) => ({ state, revision });
const run = (state: ReviewState, action: string, caps: ReviewCapability[], expected = 3, revision = 3) => transitionReview(rec(state, revision), action as ReviewAction, caps, expected);
const ALL: ReviewCapability[] = ["edit", "review", "manage"];

// Every ordinary transition with the capability it needs.
const ordinary: [ReviewState, ReviewAction, ReviewCapability, ReviewState][] = [
  ["draft", "submit", "edit", "in_review"],
  ["in_review", "withdraw", "edit", "draft"],
  ["in_review", "approve", "review", "approved"],
  ["in_review", "request-changes", "review", "changes_requested"],
  ["changes_requested", "resubmit", "edit", "in_review"],
  ["approved", "reopen", "manage", "draft"],
];
for (const [from, action, cap, to] of ordinary) {
  const ok = run(from, action, [cap]);
  assert(ok.ok && ok.from === from && ok.to === to && ok.action === action && ok.revision === 4, `${from} --${action}--> ${to}`);
}

// Capability denial: no capability, the wrong one, and no inheritance between them.
for (const [from, action, cap] of ordinary) {
  const none = run(from, action, []);
  assert(!none.ok && none.reason === "capability-denied" && none.required === cap, `${action} needs ${cap}`);
  for (const other of ALL.filter(c => c !== cap)) {
    const wrong = run(from, action, [other]);
    assert(!wrong.ok && wrong.reason === "capability-denied" && wrong.required === cap, `${other} does not grant ${action}`);
  }
  assert(run(from, action, ALL).ok, `${action} works with every capability held`);
}
assert(!run("in_review", "approve", ["manage", "edit"]).ok && run("approved", "reopen", ["manage"]).ok, "manage does not imply review, and review does not imply manage");

// Stale revision.
const stale = run("in_review", "approve", ["review"], 2);
assert(!stale.ok && stale.reason === "stale-revision" && stale.currentRevision === 3, "older revision is stale and reports the current one");
const ahead = run("in_review", "approve", ["review"], 4);
assert(!ahead.ok && ahead.reason === "stale-revision", "a revision from the future is stale too");
assert(run("in_review", "approve", ["review"], 0, 0).ok && !run("in_review", "approve", ["review"], 1, 0).ok, "revision zero");
// Two reviewers acting on the same revision: only the first wins.
const first = transitionReview(rec("in_review"), "approve", ["review"], 3);
assert(first.ok, "first reviewer succeeds");
const second = transitionReview({ state: first.ok ? first.to : "draft", revision: first.ok ? first.revision : 0 }, "request-changes", ["review"], 3);
assert(!second.ok && second.reason === "stale-revision" && second.currentRevision === 4, "second reviewer holding the old revision is stale");

// Illegal moves from a state, even with every capability and the right revision.
for (const from of REVIEW_STATES) for (const [rf, action] of ordinary.map(([f, a]) => [f, a] as const)) {
  if (rf === from) continue;
  const r = run(from, action, ALL);
  assert(!r.ok && r.reason === "invalid-transition", `${action} is not legal from ${from}`);
}
assert(!run("approved", "approve", ALL).ok && !run("draft", "approve", ALL).ok && !run("approved", "submit", ALL).ok, "no skipping review, no re-approving");

// Check order: unknown action, capability, then revision, then state.
assert(run("draft", "teleport", ALL).ok === false && (run("draft", "teleport", ALL) as { reason: string }).reason === "unknown-action", "unknown action");
assert((run("draft", "approve", [], 99) as { reason: string }).reason === "capability-denied", "capability is checked before revision");
assert((run("draft", "approve", ["review"], 99) as { reason: string }).reason === "stale-revision", "revision is checked before state");
assert((run("draft", "approve", ["review"], 3) as { reason: string }).reason === "invalid-transition", "state is checked last");
assert(!j(run("draft", "approve", [], 99)).includes("currentRevision") && !j(run("draft", "submit", [], 99)).includes("\"revision\""), "a caller without the capability learns nothing about the revision");

// Revision limits.
assert(run("draft", "submit", ["edit"], MAX_REVISION - 1, MAX_REVISION - 1).ok && (run("draft", "submit", ["edit"], MAX_REVISION, MAX_REVISION) as { reason: string }).reason === "revision-limit", "revision cannot pass the limit");
for (const bad of [-1, 1.5, NaN, Infinity, MAX_REVISION + 1, "3", null, undefined]) {
  assert((transitionReview({ state: "draft", revision: bad as number }, "submit", ["edit"], 3) as { reason: string }).reason === "invalid-input", `record revision ${String(bad)}`);
  assert((transitionReview(rec("draft"), "submit", ["edit"], bad as number) as { reason: string }).reason === "invalid-input", `expected revision ${String(bad)}`);
}

// Bad input never throws or succeeds.
for (const bad of [null, undefined, 5, "draft", [], {}, { state: "published", revision: 1 }, { state: "draft" }, { revision: 1 }]) {
  assert((transitionReview(bad as never, "submit", ["edit"], 1) as { reason: string }).reason === "invalid-input", `record ${j(bad)}`);
}
assert((transitionReview(rec("draft"), "submit", "edit" as never, 3) as { reason: string }).reason === "invalid-input" && (transitionReview(rec("draft"), "submit", undefined as never, 3) as { reason: string }).reason === "invalid-input", "capabilities must be a list");
for (const action of ["", "SUBMIT", "toString", "__proto__", "constructor", "hasOwnProperty", 5, null, undefined]) {
  assert((transitionReview(rec("draft"), action as never, ALL, 3) as { reason: string }).reason === "unknown-action", `action ${String(action)}`);
}
assert(run("draft", "submit", ["admin", "edit", "EDIT", 5] as never).ok && !run("draft", "submit", ["admin", "EDIT", "Edit"] as never).ok, "unknown capabilities are ignored and names are exact");

// Available actions, in a fixed order, limited by state and capability.
assert(j(availableReviewActions("draft", ["edit"])) === j(["submit"]) && j(availableReviewActions("draft", [])) === "[]", "draft");
assert(j(availableReviewActions("in_review", ALL)) === j(["withdraw", "approve", "request-changes"]) && j(availableReviewActions("in_review", ["review"])) === j(["approve", "request-changes"]) && j(availableReviewActions("in_review", ["edit"])) === j(["withdraw"]), "in review depends on capability");
assert(j(availableReviewActions("changes_requested", ["edit"])) === j(["resubmit"]) && j(availableReviewActions("approved", ["manage"])) === j(["reopen"]) && availableReviewActions("approved", ["edit", "review"]).length === 0, "other states");
assert(availableReviewActions("nope" as never, ALL).length === 0 && availableReviewActions("draft", null as never).length === 0, "bad input gives no actions");
for (const state of REVIEW_STATES) for (const action of availableReviewActions(state, ALL)) assert(run(state, action, ALL).ok, `available action ${action} from ${state} really works`);

// Pure: inputs untouched, repeatable.
const frozen = Object.freeze({ state: "in_review" as const, revision: 3 });
const caps = Object.freeze(["review"] as ReviewCapability[]);
assert(j(transitionReview(frozen, "approve", caps, 3)) === j(transitionReview(frozen, "approve", caps, 3)) && frozen.state === "in_review" && frozen.revision === 3, "no mutation, deterministic");

console.log("review transition checks passed");
