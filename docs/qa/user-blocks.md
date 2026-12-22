# #69 — user blocking: local candidate security/interaction checklist

Dependency: packaged #413 review and article mention migrations. This is a
post-freeze candidate only. No public or hosted block records were created.

## Policy
- The outgoing relationship is private to its creator. Public profile state
  reports only that person's own outgoing block; direction of another user's
  block is never shown. Public profile content remains public.
- Either direction prevents a direct new reply or selected @mention to the
  other person, even for API writes. Existing shared content, project
  membership and other authorized editing remain accessible. Notification
  candidate lists, badges, receipts and exact-open paths suppress blocked-pair
  activity, including activity from before the block.
- A reply to an unrelated available member in the same shared thread remains
  possible. The root composer is hidden if its author is unavailable; selecting
  an eligible nested target opens it. Cancel retains the draft and restores
  focus to the reply control when the root composer is unavailable.
- Email invite creation remains a manually shared link and must not disclose
  whether an email corresponds to an account. The recipient cannot see or
  accept links from a blocked pair; automatic acceptance skips them. The
  owner can still revoke their own links. Future username or anonymous
  single-use links must enforce this relationship on acceptance too.
- The private `user_block_controls.enabled` row defaults false. Only a
  trusted database operator can enable new blocks after security and protected
  QA. Disabling creation does not remove or disable existing blocks. Private
  Settings can unblock a previously blocked account even when unpublished.

## Test evidence and rollout gates
- `DRASHX_PGLITE_MODULE=... node supabase/review/verify-private-user-blocks.mjs`
  exercises the exact migration, own-only RLS, self/duplicate and mutual blocks,
  default-off, directed replies, forged mentions, old Review items/receipts,
  unchanged shared reads, private invite acceptance, hidden-profile unblock,
  and persistent enforcement when block creation is disabled.
- `DRASHX_BLOCK_FIXTURE=1 DRASHX_PGLITE_MODULE=... node --import ./node_modules/tsx/dist/loader.mjs scripts/verify-personal-review-browser.mjs`
  uses synthetic profiles and projects only: confirm/cancel, cached-state
  refresh, no direction disclosure, visible manuscript, disabled targets,
  existing Review suppression and Settings unblock at 320/390/1280.
- `DRASHX_BLOCK_GATE_OFF_FIXTURE=1 ...` checks no dormant controls.
- Before enabling on a hosted environment, independently review security
  definer/invoker grants, RLS permissions (including API role defaults), indexes
  and hosted advisors. Verify protected staging with two synthetic accounts,
  both directions, existing and new invites, same-project roles and all
  notification flows. Integrate #70 follow graph and later invite modes only
  if they consume this relationship contract and do not introduce a second
  block model. Never drop data-bearing relationship tables as rollback.
