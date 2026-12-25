// Claude (#160): first slice of chapter and verse editorial approval, a pure review-state
// transition helper. The caller states the capabilities it holds and the revision it last saw;
// this file looks nothing up, changes no permissions and has no session, schema or UI.
//
// States: draft -> in_review -> approved, with changes_requested as the way back. Capabilities
// are explicit and not inherited: holding "manage" does not imply "review".
//
// Checks run in a fixed order so a caller never learns more than it may: known action, then
// capability, then revision, then whether the action is legal from the current state.

export const REVIEW_STATES = ["draft", "in_review", "changes_requested", "approved"] as const;
export type ReviewState = typeof REVIEW_STATES[number];
export type ReviewCapability = "edit" | "review" | "manage";
export type ReviewAction = "submit" | "withdraw" | "approve" | "request-changes" | "resubmit" | "reopen";

export type ReviewRecord = { state: ReviewState; revision: number };

type Rule = { from: ReviewState; to: ReviewState; needs: ReviewCapability };
const RULES: Record<ReviewAction, Rule> = {
  submit: { from: "draft", to: "in_review", needs: "edit" },
  withdraw: { from: "in_review", to: "draft", needs: "edit" },
  approve: { from: "in_review", to: "approved", needs: "review" },
  "request-changes": { from: "in_review", to: "changes_requested", needs: "review" },
  resubmit: { from: "changes_requested", to: "in_review", needs: "edit" },
  reopen: { from: "approved", to: "draft", needs: "manage" },
};

export const MAX_REVISION = 2_147_483_647;

export type ReviewTransition =
  | { ok: true; action: ReviewAction; from: ReviewState; to: ReviewState; revision: number }
  | { ok: false; reason: "invalid-input" | "unknown-action" | "invalid-transition" | "revision-limit" }
  | { ok: false; reason: "capability-denied"; required: ReviewCapability }
  | { ok: false; reason: "stale-revision"; currentRevision: number };

const isState = (value: unknown): value is ReviewState => typeof value === "string" && (REVIEW_STATES as readonly string[]).includes(value);
const isRevision = (value: unknown): value is number => typeof value === "number" && Number.isInteger(value) && value >= 0 && value <= MAX_REVISION;
const isAction = (value: unknown): value is ReviewAction => typeof value === "string" && Object.hasOwn(RULES, value);

export function transitionReview(
  current: ReviewRecord,
  action: ReviewAction,
  capabilities: readonly ReviewCapability[],
  expectedRevision: number,
): ReviewTransition {
  if (!current || typeof current !== "object" || !isState(current.state) || !isRevision(current.revision) || !isRevision(expectedRevision) || !Array.isArray(capabilities)) {
    return { ok: false, reason: "invalid-input" };
  }
  if (!isAction(action)) return { ok: false, reason: "unknown-action" };
  const rule = RULES[action];
  if (!capabilities.includes(rule.needs)) return { ok: false, reason: "capability-denied", required: rule.needs };
  if (expectedRevision !== current.revision) return { ok: false, reason: "stale-revision", currentRevision: current.revision };
  if (current.state !== rule.from) return { ok: false, reason: "invalid-transition" };
  if (current.revision >= MAX_REVISION) return { ok: false, reason: "revision-limit" };
  return { ok: true, action, from: rule.from, to: rule.to, revision: current.revision + 1 };
}

// Actions the holder of `capabilities` may take from `state`, in a fixed order (for later UI use).
export function availableReviewActions(state: ReviewState, capabilities: readonly ReviewCapability[]): ReviewAction[] {
  if (!isState(state) || !Array.isArray(capabilities)) return [];
  return (Object.keys(RULES) as ReviewAction[]).filter(action => RULES[action].from === state && capabilities.includes(RULES[action].needs));
}
