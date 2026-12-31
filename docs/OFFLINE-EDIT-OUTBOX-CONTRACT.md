# AUS-272 Phase 2 — local encrypted outbox foundation

Phase 1 public offline reading already exists and remains untouched. This
2.0 backlog slice adds local primitives and a default-off, scoped server CAS/receipt migration. No UI, feature activation, hosted SQL, background sync, provider or billing change. Do not wire it into production until protected QA and owner approval. Initial support is deliberately narrower than the full future editor: private projects, an author's own plain-text commentary (including new notes and full footnote edits) and existing named standard-base translations with editable source rights. Rich commentary, editing another author, public projects, first translation edits, alternate editions, articles and expanded offline pack download remain held, not silently converted.

## Trusted-device opt-in and threat model

- Explicit opt-in on a trusted device, no private content saved by default.
  Confirm account/project while online before first enabling or downloading
  an editable snapshot. Offline edits are never authentication or permission
  evidence. After reconnection re-check actual current session, legal
  acceptance, project membership, role, Pro entitlement and source/edition
  availability before any write. Unauthorized writes fail closed.
- `lib/offline-edit-vault.ts` uses browser Web Crypto, a 16-byte random salt,
  PBKDF2-HMAC-SHA-256 at 600,000 iterations (version 1), AES-256-GCM with fresh
  random 96-bit nonce, 128-bit authentication tag and associated data bound
  to vault/version/account/project/snapshot tag. A separate device unlock
  passphrase (15–256 Unicode code points; recommend a long random phrase) is
  never stored/transmitted; do not reuse a DrashX login password. Derive a
  nonextractable key and keep only in memory while unlocked. No cloud key
  recovery. If the scheme changes, version explicitly; don't silently
  downgrade. Sources: [Web Crypto specification](https://www.w3.org/TR/webcrypto-1/)
  and [OWASP password-storage guidance](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html).
- This protects locked data at rest; it does **not** protect an unlocked
  session, compromised browser/device, same-origin XSS, malicious extensions
  or weak passphrase. Browser clearing, eviction and lost passphrases can
  cause data loss. No guarantee of secure physical disk erasure. Display
  these limits in plain language, no claim of end-to-end encrypted cloud
  sync. No local raw account/project ID, private text, key, auth session or
  token in persistent envelope metadata. Account/project scope exists only
  in the authenticated ciphertext and associated data at operation time.
- Keep encrypted private DB distinct from public reader cache and worker.
  Never have a service worker register/cache private HTML, RSC, API,
  draft, signup/login, cookie or token responses; do not send decrypted
  drafts to analytics, logs, search, URLs, or third parties. Explicitly lock
  on sign-out, account switch, tab close/visibility or timeout according to
  reviewed UX. Sign-out should not silently erase unsynced edits; warn and
  offer export/discard or lock them for the same account with device unlock.
  Clear in-memory keys/drafts, prevent late saves, require account scope and
  unlock again. Account deletion and explicit removal must offer a reliable
  local purge, including a deliberate recovery path for corrupt vaults.

## Local state contract

`lib/offline-edit-outbox.ts` validates exact scope and target, UUID operation
ID and SHA-256 revision label, a bounded opaque serialized editor payload
(160,000 UTF-8 bytes, no surrogate corruption), max 100 operations/4 MB per
account/project vault. The caller must build payload from the existing
editor content schema only (no token/session, private route, arbitrary
metadata). Preserve original text, rich document JSON and footnotes bytes
for server-side validation; do not parse/render unknown payload as HTML.

- One outstanding operation per distinct canonical target. Existing
  commentary target uses actual entry ID; new commentary uses a stable
  logical draft UUID so more than one note per verse is possible. Translation
  target includes the exact editable edition. Server independently validates
  canonical verse, range, project, actor and edition. Creation uses a
  server-issued absence/base revision token for the authorized draft target.
- A not-yet-sent edit can be replaced with a fresh operation ID and same
  baseline. Persist `inflight` atomically **before** sending. After timeout,
  disconnect or ambiguous HTTP response, retry exact ID + immutable payload
  and base revision; don't generate a new ID or overwrite an in-flight one.
  One request at a time per vault; cross-tab CAS before every state transition.
- Only accept exact, committed, authenticated receipt bound to op ID, target,
  expected base revision and SHA-256 payload digest, plus resulting revision and
  actual commentary entry ID (must match existing ID; null for translation).
  Only after exact receipt and durable CAS, refresh authorized server data;
  do not create a new edit for a logical draft against a guessed entry ID.
  Do not clear on generic success, redirect, unparseable response or timeout.
  Conflict and denied/blocked retain data and do not automatically retry. A
  blocked response pauses the entire vault until explicit resolution; never
  blindly continue transmitting other edits after a possible permission loss.
  Compare latest authorized server history side by side; explicit
  human-reviewed resolution creates a fresh operation with new baseline,
  never overwrites automatically. Blocked access does not bypass permissions.
- **Server adapter:** migration `20261231115800_offline_edit_receipts.sql`
  adds private RLS-protected controls/receipts and public invoker wrappers
  `offline_edit_snapshot(p_project,p_kind,p_verse,p_entry,p_edition,p_draft)`
  and `apply_offline_edit(p_project,p_operation,p_kind,p_verse,p_entry,p_edition,p_draft,p_base,p_payload)`.
  Snapshot returns the exact checked content+base token for an authorized
  target, not an arbitrary client revision. For commentary, content is null
  for a new logical draft; payload accepts only `body,notes,style,title,end`
  (server builds exact plain text document, end canonical ID or null).
  For existing standard named translation, payload accepts `body,notes`;
  snapshot verifies existing named/work/edition/family settings and live
  source rights/revision. Notes are exact `{sort_order,body}` list; no unresolved
  footnote tokens or markup interpretation. `lib/offline-edit-rpc.ts` provides
  strict argument/response decoders that preserve raw payload bytes.
  Accounts must be confirmed, nonanonymous, legal current, current
  server-derived Pro author or true owned-project grant, and actual current
  permission. Project must be private, project-history and offline switches
  must both be enabled. Own commentary only, add/edit permissions for new,
  active share/other author/rich document refused. Project/membership/auth
  locks, parent/child footnote locks, source and named edition locks,
  current revision SHA-256 comparison and exact historical prior wording
  precede the checked save and immutable receipt in one transaction.
  Receipt stores only target + hashes and resulting identity (not raw payload).
  Exact retry checks current rights and returns original receipt; altered
  ID/payload/target or reuse of logical draft fails. Stale content returns
  a bound conflict without writing; 42501 is confirmed permission denial
  and pauses the vault; ambiguous errors retain inflight bytes. Preserve
  original source and author; no publication or translation naming changes.
  Same-origin authenticated RPC, no service key, no background worker or
  automatic retry until app has verified current online identity and
  persisted inflight CAS. Never treat a generic response as a commitment.
- `lib/offline-edit-storage.ts` opens separate private IndexedDB only on
  explicit opt-in, stores ciphertext envelopes only and uses transactional
  compare-and-swap by random snapshot tag. No overwrite or deletion after a
  stale read even across tabs. Report success only on transaction completion.
  On quota/blocked/corrupt/unavailable, keep previous ciphertext and unpersisted
  plaintext only in current unlocked view; show storage/error status and
  allow safe explicit export, never silently drop draft. Avoid silent
  eviction: check aggregate device capacity and per-device vault count in UI,
  since browsers enforce overall storage limits.

## Page

`app/projects/[slug]/tools/offline` with `lib/offline-edit-session.ts` (device) and
`lib/offline-edit-server.ts` (server). Decisions to review:
- The page itself is private and never cached, so it must stay open while offline.
  After a restart, waiting edits are still on the device but need a connection to
  load the page before unlocking.
- A device finds its vault by a SHA-256 of account and project in localStorage.
- After 30 idle minutes, text being written is stored, the key is dropped, and open
  chapters stay in memory only, sealed with the dropped key.
- A refused edit pauses the vault. The person checks it against the current version
  and either discards it or queues it again as a new operation.
- Only 42501 counts as a refusal. An edit the database rejects for another definite
  reason (22023, 40001) stays in flight and is retried; it can be downloaded or
  removed with the device copy. The page validates first so this should not happen.

## Required next QA

Pure queue and encryption tests plus actual Chromium IndexedDB CAS, stale
deletion, scope isolation and cleanup. These are primitives; not a substitute
for end-to-end protected app QA. Server adapter has rollback ACL/scope/history, footnote/source/family change, exact receipt, revocation and real PG concurrent duplicate/child/stale tests. Before UI release, run full independent protected QA on the final UI candidate, including corpus and alternate-scope refusal; never claim full offline editing from this conservative initial adapter.
Then test 320/390/1280, Safari/iOS storage and offline install/reconnect,
sign-out and account switching, stale revision conflict/history and resolution,
network response lost after commit, membership revoked, quota/corruption,
fresh restart and wrong passphrase, and confirm worker/network/cache never
contain decrypted private data. Keep 2.0 disabled until approved.

Chapter preparation uses ordered batches of up to 10 snapshots after one initial access probe. Each result is the same guarded per-target revision or an explicit denial, never truncated content; oversized snapshots stay online. The sync POST bounds UTF-8 request bytes while streaming and rejects malformed or oversized input before project lookups.

When a committed receipt changes a cached verse, the UI stays in the refresh state and cannot open an edit on the old server revision. Only the latest same-chapter response updates the snapshot, and failed post-commit refresh removes that chapter from editable memory until the reader opens it online. The outbox and confirmed server write are retained; no automatic overwrite or rebase.
