# #70 — local block-compatible follow graph

Dependent on the #69 migration. This is not a production activation.

- A follow is directional. Mutual is only shown to a party who already
  follows the other account. Raw records are visible only to their
  outgoing owner; the incoming list is not exposed. Only private own
  aggregate counts and the private outgoing list are added in Settings.
  Anonymous profile/API/HTML/metadata remain unchanged until #269
  independent per-section visibility is implemented.
- Separate owner-controlled follow creation defaults false and also
  requires block creation to be enabled. Existing follows can be removed
  if creation is disabled and if the other profile became unpublished.
- Both directions of an existing block prevent following. Inserting a
  block removes both follow rows in the same transaction. Unblocking
  never restores follows. Pair-scoped advisory transaction locks
  serialize competing follow and block writes; app controls are not a
  security boundary. Only a separately authorized refollow creates a row.
- Follow/unfollow are explicit reversible actions without extra Save
  or page navigation. Block requires confirmation; changes are reflected
  in the same profile controls and private Settings.
- `DRASHX_PGLITE_MODULE=... node supabase/review/verify-private-follow-graph.mjs`
  checks exact migrations, private RLS, own-only actions, gate dependence,
  duplicate/self, mutual and private counts, both-direction block removal,
  no restoration, hidden-profile unfollow and rollback safety.
- `DRASHX_FOLLOW_FIXTURE=1 DRASHX_PGLITE_MODULE=... node --import ./node_modules/tsx/dist/loader.mjs scripts/verify-personal-review-browser.mjs`
  verifies actual phone/desktop profile and Settings flows; `DRASHX_FOLLOW_GATE_OFF_FIXTURE=1`
  verifies absent dormant controls. PGlite is single-connection; separately
  verify overlapping two-connection transactions on real protected
  PostgreSQL before hosted activation, including block-vs-follow races.
- Independent security review of RPC/trigger ACLs and protected QA remain
  required. Never upload, publish, or enable a gate solely on local test
  evidence; no external messages or paid services are involved.
