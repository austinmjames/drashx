# #413 — reply thread foundation (local review only)

This is an **unreleased foundation**, not a deployable migration or a user-facing
feature. It leaves the current flat reply behavior untouched. Follow the canonical
Material 3 interaction contract (#332).

- A root reply has both relationship fields null (including existing flat replies).
- A new reply to a reply submits only the immediate parent's ID. The server looks
  it up within the same RLS-authorized discussion and derives the top-level root.
  Authenticated clients cannot set or update the root; relationships are immutable.
- A removed root or parent leaves the structural ID on surviving replies. Render a
  neutral unavailable/deleted placeholder, never a private identity. Do not
  cascade an individual reply's deletion to other authors. An entire commentary
  deletion continues to use existing permissions and its existing cascade.
- Group replies under their root, one visual nesting level, stable creation time
  and ID order. Preserve immediate parent identity for the caption and composer.
  Reject contradictory present ancestry and cross-discussion IDs.
- The direct notification recipient is the immediate parent author if still an
  active authorized member, not self; deduplicate with explicit mentions.
  This helper is a policy reference only: server-side delivery/read receipts and
  per-project Review integration are **not yet implemented**. Article replies
  require their own discussion persistence and exact article target; never
  pretend a chapter/verse target represents an article.

## Local verification

`node --import ./node_modules/tsx/dist/loader.mjs scripts/verify-reply-thread.ts`
tests grouped nested/grandchild replies, deleted ancestry, same-timestamp ordering,
cross-discussion IDs, conflicting/cyclic data, a 5,000-reply chain, membership and
recipient deduplication.

`DRASHX_PGLITE_MODULE=/path/to/pglite/dist/index.js node supabase/review/verify-commentary-reply-thread.mjs`
loads the complete current schema into a disposable database, then applies the
review-only SQL prototype. It tests legacy roots, normal and nested creation,
server-derived roots, same-project/cross-project rejection, non-editor/guest/
revoked-member rejection, forged roots and retargeting, existing edit/resolve,
individual deletion preserving surviving descendants, and original note cascade.

The prototype is intentionally outside the migration directory. Integrate with
the real schema only after migration and rollback review, protected staging test,
and #401/#42 notification integration. No new table or provider, paid plan,
real user data, or external notification send is needed for this prototype.

## Commentary UI follow-up (still unreleased)

The implementation reads the new structural columns only when the server-side
`DRASHX_NESTED_REPLIES_ENABLED=1` prototype gate is enabled. Missing columns
fall back to ordinary flat replies; the default is off. A selected reply uses
one existing composer, shows its permitted project alias, and can be canceled
without clearing the typed draft. Deleted parents are shown as unavailable and
all descendants remain under the single root group. Replies to hidden/private
or removed targets do not reveal identity information. The server refuses an
explicit nested target when the gate is disabled or the target is invalid; it
never silently converts the submission to a root reply.

Run `DRASHX_NESTED_REPLY_FIXTURE=1 DRASHX_PGLITE_MODULE=/path/to/pglite/dist/index.js
node --import ./node_modules/tsx/dist/loader.mjs scripts/verify-personal-review-browser.mjs`
against an optimized local fixture build. This uses the review-only schema in
the disposable DB and exercises the real composer at 320/390/1280 widths. No
user data or real notification is sent. Keep the flag off on production until
the migration, direct notification integration and article work pass protected
QA. An old version may display existing nested replies flat during rollback,
but never deletes their content or structural IDs.

## Article notes follow-up (still unreleased)

Article notes already have an immediate parent and a quote on root notes.
The separate review-only SQL prototype adds a derived root, backfills historical
same-article chains without renumbering or losing quotes, refuses legacy cycles,
and removes the reply-to-reply cascade while retaining whole-article deletion
and the existing authenticated read/post permissions. It does not grant new
article-note editing or deletion permission; account deletion can still anonymize
the author as in the existing schema. Run
`DRASHX_PGLITE_MODULE=/path/to/pglite/dist/index.js node supabase/review/verify-article-reply-thread.mjs`.

When the server prototype gate and article columns are available, article notes
use one composer for roots and nested replies. The selected target is labeled
with a project-permitted alias, cancellation preserves the draft, selecting a new
passage still creates a root note with the quote, and all descendants use one
visual indentation level. Missing article thread columns keep the existing
legacy form available. Article notification delivery and exact Review links
remain a subsequent integration; the gate stays off.

## Direct reply activity (review-only database prototype)

`supabase/review/direct-reply-activity-prototype.sql` follows both thread
prototypes. The immediate recipient is captured in non-exposed, RLS-protected
private tables by narrowly scoped trigger functions. The triggers derive the
recipient from the validated existing parent, recheck same discussion and
posting permission, and exclude self. They do not capture historical
service/import writes without a current author session. Existing descendants
retain their captured recipient when the parent is later deleted; revoked
members can no longer view either notifications or their receipts.

A source-typed activity projection combines direct commentary replies, direct
article replies, existing explicit commentary mentions and unresolved replies
on one's own commentary, deduplicating overlapping reasons. Counts do not load
the reply text, and project-specific list/open functions require the project to
be explicit. Article and commentary IDs may overlap: the cursor and receipt
are source-typed. Reading is separate from resolving. No historical article
reply notification is created retroactively, and no notification email or push
is sent. Article notes do not yet support explicit mention picking, only their
direct reply activity.

The private write triggers are the only new security-definer functions, with
empty search paths and revoked execution grants; the projections/open
function remain security invoker with active RLS. This review SQL is not a
release-ready migration. Run
`DRASHX_PGLITE_MODULE=/path/to/pglite/dist/index.js node supabase/review/verify-direct-reply-activity.mjs`
on the full disposable schema. A gated Review UI and protected release
verification are still required.

## Unified Review UI integration (unreleased and protected-QA gated)

Integrated the local #413 stack onto the exact project-scoped #401/#40
candidate, retaining its compact send button, active project selector, reader
width/coverage controls and existing review routes. With the local prototype
gate enabled and new RPCs available, Review has Unresolved and Mentions &
replies (no extra selector), source-typed ten-item pages, private project counts,
and direct article or commentary targets. Article targets resolve the article's
current authorized scope, focus the exact note, and offer a scoped return link.
Opening marks only the typed item read, not resolved. A missing new RPC or
thread column leaves legacy Review/flat replies in place.

Run `DRASHX_REVIEW_ACTIVITY_FIXTURE=1 DRASHX_PGLITE_MODULE=/path/to/pglite/dist/index.js
node --import ./node_modules/tsx/dist/loader.mjs scripts/verify-personal-review-browser.mjs`
with the optimized fixture build. The fixture applies the three review-only SQL
prototypes locally and tests colliding source IDs, identical timestamps, typed
pagination, exact reply focus/read/return, per-project counts, project switch
and removal of duplicate notification entries at 320/390/1280. The feature is
off by default and has no external notification delivery. Migration generation,
independent security review and protected staging remain mandatory. Do not
include this in any already-frozen release.

## Packaged migration, disabled by default

The staged migration file generated locally with official Supabase CLI v2.81.3,
`supabase/migrations/20261222062501_nested_reply_activity.sql`, packages the
three tested SQL prototypes in one transaction and adds an **independent
database activation gate**. Both the server environment setting and the
authorized database capability must be true. The migration itself sets the
database capability false. Authenticated clients cannot update it, and a
direct API insert cannot bypass it to create nested commentary replies or
multi-level article replies. Legacy flat commentary and root-level article
notes/replies remain available. New direct activity capture/open/list is
disabled until the operator explicitly enables it after protected QA and
security review. There is no migration-time notification or external send.

The review-only prototype files remain available for historical-schema tests;
the packaged-migration fixture verifies the exact real SQL separately, not
merely the preview files. On rollback, turn the application and database gate
off and keep the additive schema/data. Do **not** drop structural columns or
restore the self-cascading article foreign key after nested replies exist;
review any eventual reverse migration and orphan handling separately. A
protected disposable database may enable the gate for QA; production
enablement remains a separate approved release action. Real hosted security
advisors and independent review remain required; all current tests are local.

### Article explicit @mentions (dependent, same default-off gate)

Migration `20261222063147_article_reply_mentions.sql` follows the packaged
thread migration. It adds a separately discoverable `article_mention_capability`
RPC (authenticated users only). A missing RPC, disabled app flag, or disabled
database owner controls fall back to the ordinary article composer. The article
mention control defaults false even if the existing nested-reply control is
already enabled. No
historical tags are inferred from text, and the migration does not activate
any gate.

A reply author can select up to five other current project members using the
same keyboard/touch mention picker as commentary; the target IDs and current
labels must match the project's privacy-safe candidate list, and labels must
appear in the reply. The author can cancel and reselect the reply target
without losing the draft. Ordinary notes remain untagged. The database
rechecks permission, same-project identity, body and recipient eligibility
even for direct API writes. A captured private recipient index is RLS-filtered
to that recipient's currently accessible project. The combined Review queue
uses one source-typed item even when the same recipient is both directly
replied to and mentioned; article mention-only opens and read receipts work
without marking a commentary reply with the same numeric ID.

Local test entry points:
- `DRASHX_PGLITE_MODULE=... node supabase/review/verify-article-reply-mentions.mjs`
- `DRASHX_ARTICLE_MENTION_FIXTURE=1 DRASHX_PGLITE_MODULE=... node --import ./node_modules/tsx/dist/loader.mjs scripts/verify-personal-review-browser.mjs`
- `DRASHX_ARTICLE_MENTION_LEGACY_FIXTURE=1 ...` simulates the previous packaged
  thread migration without the new article-mention capability.
- `DRASHX_ARTICLE_MENTION_GATE_OFF_FIXTURE=1 ...` tests the new migration with
  the article-mention control off while nested replies are on.

Before activation: independent database/security review (including account
blocking integration and hosted advisors), protected QA with both capability
states, and verified project revocation. No external notification or email is
sent. Disable the article-mention control to stop new tagged replies without
removing existing authorized notifications; disable both thread gates for
full rollback. Retain new recipient and receipt rows rather than dropping data.
