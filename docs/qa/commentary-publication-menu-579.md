# Commentary actions and publication eligibility (#579 / #332)

Local post-launch candidate on the frozen 1.0.0 tree. No database migration,
publication activation, public sharing rule, existing private draft or
author/owner permission changes.

- The visible menu reads **Edit**, **Publish** or **Unpublish** (pending
  requests use **Review publication**), and separated **Delete**. Accessible
  Edit/Delete names retain commentary context. Existing share and second
  opinion actions remain separate; navigation does not publish or withdraw.
- Existing chapter-level capability and managed-publication reads identify
  possible candidates. An owner who is not the source author cannot submit
  someone else's unpublished commentary. No new read is added to chapter
  loading. Opening the eligible menu requests the existing
  `my_work_publication` RPC via a bound read-only server action; only a
  small label/status result reaches the menu, never the private snapshot.
- Show Publish only for the original author when publication is enabled and
  the exact project is public. Pending requests are reviewable only by the
  authorized author/current owner. A previously approved copy remains
  explicitly unpublishable even if the project's public visibility or
  global publication feature is later off; the existing server still checks
  actor, membership, revision and authorization. Failed or malformed checks
  omit the action and allow reopening to retry; no implied permission.
- Other menu actions stay immediately available. A publication check shows
  feedback only if still running after 200 ms. Closing the menu invalidates
  outstanding requests; new opening gets fresh state, and a changed menu size
  is positioned again without closing/reopening. Keyboard focus goes to the
  first visible actionable item, and async results cannot steal focus from
  another action. The existing top-layer dialog, guarded workspace navigation,
  draft confirmation and delete confirmation remain in place.
- Publish enters the existing exact-source review with required explicit
  consent; collaborating authors request owner approval, while owners
  approve the exact pending copy. Unpublish enters the same review and
  requires the separate explicit withdrawal action. The commentary review
  button labels distinguish Unpublish from Withdraw request; article
  publication retains its existing wording.

Offline model assertions:
`node --import tsx scripts/verify-public-work-publication.ts`. For actual
optimized browser/PGlite tests, run
`DRASHX_COMMENTARY_PUBLICATION_MENU_FIXTURE=1` in
`scripts/verify-personal-review-browser.mjs` with the isolated local PGlite
module. It uses only synthetic projects, accounts, source texts and real
local SQL/permissions. At 320/390/768/1280 assert no menu-state RPC on chapter
load, actual delayed eligibility and failure/reopen, private/public project,
author/owner/viewer, visibility versus separate sharing, exact consent,
approve/withdraw, and no automatic public write. Focused 1280 also checks
closing while the publication read is pending and withdrawal with feature
off/private project. Verify existing reader/editor/menu regression separately.

No live action, protected staging result or activation implied. Retarget
after Wednesday launch, reconcile compatible reader changes and rerun
protected exact QA before release.
