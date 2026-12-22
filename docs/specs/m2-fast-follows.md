# Milestone 2 — mvp fast follows

Account-synced settings, public profiles, social controls (follow, block, invites), reader font toggles, locked Pro UI previews, and help guides.

Phone layout (#001) and skeleton loaders (#002) still apply. Their acceptance is an invariant in AGENTS.md.

## #006 — Reader font, theme, and script options

`[2][p2] [Done:2026-12-14] #006 (x1): Reader font, theme, and script options`

## R2c — Reader options

Added Dec 12, 2026 (Austin). Small and self-contained, so it can ship any time after R2.

**Scope.** A reader options menu with these settings: font size, light/dark/system theme, layout (side by side, or stacked like Sefaria's stacked reader, with the original above the translation for each verse), Hebrew vowel points (niqqud) on or off, and cantillation marks (te'amim) on or off.

**Acceptance.**

- Side by side puts the original and the translation in two columns per verse. Stacked puts the translation directly under the original for each verse. Phones always use stacked.
- Vowels off strips niqqud (U+05B0–U+05BC, U+05C1–U+05C2, U+05C7) for display only. Cantillation off strips the accents (U+0591–U+05AF) and also meteg (U+05BD) and rafe (U+05BF). The two settings are independent, so a reader can keep vowels and hide cantillation. Maqaf and sof pasuq stay.
- Font size has at least five steps (or a slider). It scales the original and the translation together, with an optional separate size for the original. Line height adjusts with it, and layout doesn't break at the largest size on a phone.
- Theme offers Light, Dark and System (follows the device). Dark mode covers every page, not just the reader, with readable contrast for Hebrew points and cantillation (WCAG AA). The theme is applied before first paint, so there's no white flash.
- Settings stick: in local storage for visitors, on the profile for signed-in users, and they apply across every book and chapter.
- The stored text never changes. Stripping happens at render time, and word study (R2b) still sees the full pointed word.
- On a mouse or trackpad, scrollbars are thin and rounded, use the monochrome foreground, and fade out about a second after scrolling stops. A phone keeps the system scrollbar.
- On a phone, the word-study sheet has a grabber and rests at a medium height. Dragging it up fills the screen, and dragging or flicking it down dismisses it. Scrolling the reader leaves the sheet open.
- The word-study card stays compact: the word, its lemma, the gloss, one plain-English grammar line, and a prefix or suffix note only when that affix is present. Render the complete pointed Hebrew word at regular weight, distinguishing affixes with an accessible muted tone and the stem with stronger contrast. Preserve the combining marks, graphemes and RTL. Use readable contrast-led transliteration rather than requiring bold.

**Schema and architecture.** One `reader_prefs` JSON column on the user profile (or a `user_settings` row) for signed-in users. No change to `verses`.

## #007 — Registration and profile menu

`[2][p2] [Done:2026-12-14] #007 (x1): Registration and profile menu`

## R2d — Account and profile

Added Dec 12, 2026 (Austin).

**Scope.** Registration asks for full name, email and password. A profile icon in the top bar opens a dropdown with Profile, Settings and Log out.

**Acceptance.**

- Sign-up requires full name, email, and password. The public catalog does not ask for or use religion.
- The profile page edits the display name and shows the email. Settings holds the reader options (R2c) and, later, notification preferences.
- The profile icon shows initials when there is no avatar. On phones the dropdown opens as a sheet.
- Existing accounts without a display name are asked once after sign-in, and can skip.

**Schema and architecture.** Add `full_name` and `religion` to `profiles` (create `profiles` if R1 kept names only in auth metadata), with RLS so users read and edit only their own row, plus the names of people they share a project with. The sign-up form writes `full_name` into auth metadata and a trigger copies it to `profiles`. Legacy religion values remain private and are not overwritten by a display name change.

## #039 — Material 3 redesign across published routes

**Current authority:** [DrashX one-page style guide](../STYLE-GUIDE.md), GitHub #23 and #332. Do not implement the superseded iOS monochrome brief; preserve current navigation and verify only remaining UI gaps.

`[2][p2] [In Progress] #039 (x1): Material 3 redesign across published routes`

**Status.** The Material 3 rollout replaces the earlier iOS design. Update the functional app first. Redesign the standalone marketing homepage last, after the other listed work is complete.

**Scope.** Apply Material 3 light and dark roles, typography, shapes, state layers, and icon-led controls to the shared shell and every application surface. Preserve existing access controls, deep links, Hebrew/Greek typography, mobile stacked scripture, and commentary editing.

**Acceptance.**

- Top app bar: DX icon, passage search, project dropdown, and desktop Profile.
- Use filled primary buttons, tonal secondary actions, and native icon controls where familiar, with visible keyboard focus and touch-sized targets.
- Use distinct surface containers for navigation, lists, cards, menus and dialogs. Avoid applying accent blue to reading content.
- Verify every published route in light/dark at phone, tablet, and desktop widths, including working flows and accessible names. Keep verse selection as neutral gray only.
- Update marketing pages and their screenshots in the last homepage release; preserve the current page until then.

## #083 — Review Material 3 and remove redundant UI every 20 main merges

`[2][p2] [In Progress] #083 (x1): Review Material 3 and remove redundant UI every 20 main merges`

**Acceptance.** Review core and changed flows after each batch of 20 merged main PRs, in addition to normal release checks. Check phone/tablet/desktop, dark and light, keyboard and focus, tap targets, zoom/overflow, reduced motion, and Hebrew RTL. Track defects, fix and retest them, and remove duplicate controls or steps without deleting user data or cutting necessary routes. Maintain the [changelog](../CHANGELOG.md) for GrokBot.

## Added requests

These were not separate items in the previous roadmap. Each one is backlog.

## #042 — Highlight the word until card closes

`[2][p2] [Done] #042 (x1): Highlight the word until card closes`

**Shipped.** The word that opens the lexicon has a neutral background until the card closes. Dismissal returns keyboard focus without reopening the card or overriding focus placed elsewhere. Verse selection remains separate.

## #047 — Four collapsible settings accordion sections

`[2][p2] [Backlog] #047 (x1): Four collapsible settings accordion sections`

**Scope.** Refactor the main Settings menu into four collapsible accordion sections: Profile, Account, Need Help, and Legal.

## #048 — Keep reader settings inside the reader

`[2][p2] [Backlog] #048 (x1): Keep reader settings inside the reader`

**Scope.** Remove Reader settings from the global Settings menu and mount them exclusively inside the reader interface.

## #049 — Save account settings through backend APIs

`[2][p2] [Backlog] #049 (x1): Save account settings through backend APIs`

**Scope.** Create backend API endpoints and database persistence to save user settings to the authenticated user account.

## #050 — Store mobile and desktop settings separately

`[2][p2] [Backlog] #050 (x1): Store mobile and desktop settings separately`

**Scope.** Partition user settings storage by device type (mobile vs. desktop) so setting updates on mobile and desktop save and sync independently per account.

## #051 — Policies and attributions inside Legal settings

`[2][p2] [Backlog] #051 (x1): Policies and attributions inside Legal settings`

**Scope.** Add Policies and Attributions sub-views inside the collapsible Legal section in Settings.

## #052 — Show locked Pro controls to free users

`[2][p2] [In Progress] #052 (x1): Show locked Pro controls to free users`

**Scope.** Render all Pro features and controls in the UI for free-tier users in a visible but locked/disabled state that triggers an upgrade prompt on interaction.

**Shipped preview.** Each project has one compact Pro disclosure and one plan link, with working translation editing and PDF export distinguished from planned features. Availability follows current project permissions. Per-control gating and checkout have not shipped.

## #053 — Word card tabs for info and references

`[2][p3] [Backlog] #053 (x1): Word card tabs for info and references`

**Scope.** On the word card, have a segmented control to switch between word information and references. References show all the verses where that word appears (toggle between translation and original text view).

## #054 — View all notifications history page

`[2][p3] [Backlog] #054 (x1): View all notifications history page`

**Scope.** Build a dedicated "View All" notifications page displaying the user's complete comment notification history with status and user filter controls.

## #055 — Public profile pages for every user

`[2][p3] [Done] #055 (x1): Public profile pages for every user`

**Scope.** Create public-facing user profile routes and page views accessible to all users.

**Shipped.** Each user can publish or unpublish a shareable Profile. It is private by default and separate from Account. The profile can show a chosen name, bio, status, image, primary language, interests, author and organization websites, and individually opted-in religion, denomination and selected project titles. It does not share account fields or private project links. Social discovery and bookstore-specific controls remain separate.

## #056 — About, organization, website, and bookstore

`[2][p3] [In Progress] #056 (x1): About, organization, website, and bookstore`

**Scope.** Add editable profile fields for About, Organization name, Website, and Bookstore link (such as an Amazon Author URL) in Profile settings and render them on public user profiles.

## #057 — Custom avatar color and icon builder

`[2][p3] [Backlog] #057 (x1): Custom avatar color and icon builder`

**Scope.** Build a custom avatar builder in Profile settings allowing users to select a background color, choose an icon or single letter, and set the icon/letter foreground color.

## #058 — Block users from their public profile

`[2][p3] [In Progress] #058 (x1): Block users from their public profile`

**Scope.** Implement user blocking from public profile pages, persisting block relationships in the backend and hiding/restricting interactions between blocked users.

### #058 block interaction contract (local dependent candidate)

- Private directional owner-managed blocks; the other account cannot inspect
  the incoming relationship or unblock it. Repeating the same block is
  idempotent; mutual blocks are independent. Accounts can unblock from
  Settings → Security even if the blocked profile is unpublished.
- Existing shared project membership, manuscript and conversation reads,
  authorized editing, and past records are preserved. Direct replies to a
  blocked account and newly selected @mentions fail in both directions; the
  composer shows only available reply targets, and blocked-pair Review items
  and badges are withheld. Replies to an unrelated third party in a shared
  discussion remain possible.
- Existing email invites are manual links; do not turn creating a link into
  an account-existence oracle. Blocked invite recipients cannot view or accept
  those links, even if the link predates the block. Owner can manage/revoke
  outgoing links. Future username/one-time invite modes must apply the same
  acceptance guard; follow graph activation remains separately gated.
- New block creation is disabled by default; previously created blocks
  remain enforced if creation is disabled. Never drop existing block rows
  on rollback. Local QA precedes separate security, protected staging and
  release approval. No production change or external notification.


## #059 — Follow and unfollow from public profiles

`[2][p3] [In Progress] #059 (x1): Follow and unfollow from public profiles`

**Scope.** Implement user following/unfollowing from public profile pages and persist follower relationships in the backend.

**Local dependent candidate.** A single private directional follow graph,
mutual follows visible only to the two parties, and private own follower/
following counts in Settings. An existing block in either direction prevents
new follows, and making a block transactionally deletes both directional
relationships. Unblocking never restores follows; selection is explicit.
Both creation controls default off and the follow capability requires block
creation to be available. Users can unfollow from Settings even when the
other profile is unpublished. Public follower/following count visibility
is a separate per-section opt-in in #269; no anonymous count or incoming
follower list is added here. Future #272 messaging consumes the same graph.
See [follow QA](../qa/follow-graph.md).

## #060 — Invite a user to a project from profile

`[2][p3] [Backlog] #060 (x1): Invite a user to a project from profile`

**Scope.** Add an "Invite to Project" button and project-selection modal on public user profile pages to send project collaboration invites.

## #061 — Rename original-size toggle to translation size

`[2][p3] [Backlog] #061 (x1): Rename original-size toggle to translation size`

**Scope.** Rename the "Separate Original Size" toggle in reader options to "Different Translation Size", binding the primary font-size slider to Original text and enabling a secondary Translation font-size slider when toggled on.

## #062 — Static user guide for core workflows

`[2][p4] [Done:2026-12-15] #062 (x1): Static user guide for core workflows`

**Scope.** Create a static/markdown User Guide documentation page covering core reader and workspace workflows.

## #063 — Static keyboard shortcut guide page

`[2][p4] [Done:2026-12-15] #063 (x1): Static keyboard shortcut guide page`

**Scope.** Create a static/markdown Keyboard Shortcut Guide documentation page listing all application shortcuts.

## #064 — Link both guides from Need Help

`[2][p4] [Done:2026-12-15] #064 (x1): Link both guides from Need Help`

**Scope.** Link the User Guide and Keyboard Shortcut Guide inside the collapsible "Need Help" section in Settings.

## #065 — Remove inline shortcut hint labels

`[2][p4] [Done] #065 (x1): Remove inline shortcut hint labels`

**Shipped.** Reader options no longer repeats the keyboard hints next to Theme and Layout. Both shortcuts still work and are documented in the Keyboard Shortcut Guide under Settings → Need Help.
