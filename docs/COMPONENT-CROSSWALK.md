# Components sheet compared with the code (#496)

Compared on December 31, 2026 at commit `23d324cf` (release 1.0.22) with **DrashX Components Library Spec Sheet** in Google Drive, tab Components, cells A1:N138 (137 components). The source sheet was last changed December 23, 2026 (23:36:56 UTC). Design rules: [STYLE-GUIDE.md](STYLE-GUIDE.md). List of what is in the code: [COMPONENTS.md](COMPONENTS.md).

Independent QA, December 31: the live sheet has the same 137 unique IDs and matching component names (the BIDI example is HTML-escaped for Markdown). Regenerated the import/route registry against the 1.0.25 candidate (tree `1280b69e`); 163 shared parts, zero unimported. The status classification below is the 1.0.22 comparison except for the explicitly corrected navigation note and the AUS-350 candidate shared recommendations component. This does not assert a full fresh visual audit of every screen.

Read from the code, not by viewing every screen. "Not built" means no matching code was found. **The sheet is a proposal.** Shared, One place and Partly describe what is live or merged; a Not built row is an idea, not approval to build it.

| Status | Meaning | Rows |
| --- | --- | --- |
| Shared | A shared part exists; use it | 40 |
| One place | Built, but inside one screen or copied | 27 |
| Partly | Some of the row is built | 35 |
| Not built | No matching code | 32 |
| Decided against | A later decision rules it out | 3 |

## Fix first

Patterns the app repeats today, most useful first. Do one at a time, keep the look, and change no other styling with it.

1. **Tab keyboard handling** (UI-04): `look-builder.tsx`, `word-study-tabs.tsx`, `intro-panel.tsx`, `panel-tabs.tsx` and `settings-segments.tsx` each write their own arrow, Home and End keys. They already differ: `intro-panel.tsx` and `panel-tabs.tsx` do not reverse the arrows right to left. Share one hook.
2. **Copy button** (PRJ-04, SOC-06): nine files call the clipboard themselves, and tell people about a blocked copy in different ways. Share one `copyText` with one message.
3. **Empty message** (HOM-06): the articles page, the chapter's articles panel, edition records, languages and section pages still write their own line. Use `EmptyState`.
4. **Load more** (RES-06): word study loads in place; notifications, message reports and version history use their own page links. Share one control with a retry.
5. **Import screens** (SYS-01): spreadsheet, Word and backup files each choose and check a file separately. Share the file field only.

Done since December 24: switch (UI-03), text boxes (UI-02), dialogs (UI-06), page title row (`PageHeader`), search boxes (`SearchField`), text editor frame (`editor-chrome.tsx`), empty message component (HOM-06).

## Design tokens

What the sheet asks for, and the color role to use instead. Every role has a light, dark and sepia value in `app/globals.css`, so a component never names a theme.

| Sheet | Use | Live value: light / dark / sepia | Note |
| --- | --- | --- | --- |
| Page `#F7F9FC` / `#12151B` / `#F4EFE6` | `bg-canvas` | `#f7f9fc` / `#151617` / `#f4efe6` | Dark is now neutral gray, not blue-black |
| Card `#FFFFFF` / `#1A1F28` / `#FBF7F0` with `bg-surface` | `bg-surface`; for groups, `bg-md-surface-container` | `#ffffff` / `#1c1d1f` / `#fbf7f0`; group `#f1f3f4` / `#232426` / `#f0e8db` | Most cards are the group color, without a border |
| `bg-white/85 backdrop-blur-md` | `bg-canvas` or `bg-md-surface-container` | As above | Reading surfaces stay opaque; the app uses no blur |
| Chart line `#1A73E8` | `md-primary` | `#1965ce` / `#8ab4f8` / `#1e56a0` | No such chart is built |
| `border-md-primary` on a selected verse or card | `bg-highlight-selection`, no border | `#e9eaec` / `#323338` / `#efe6d5` | Selection is neutral by decision |
| `bg-md-secondary-container` for the active item | The same | `#dcdfe4` / `#37393c` / `#ddd2bf` | Matches |
| `bg-md-dialog`, `bg-scrim/40`, `rounded-t-3xl` | `sheetSurfaceClass`, `dialogSurfaceClass` | `#ffffff` / `#1c1d1f` / `#fbf7f0` | Never write the classes by hand |
| `border-border-control` | The same, on controls only | `#737b8b` / `#92959a` / `#847465` | Matches |
| `border-border-subtle` on every card | Only where a surface change is not enough | | Quieter than the sheet |
| `text-md-primary` links | The same, underlined | | `verify-quiet-color.ts` checks this |
| `rounded-full`, `rounded-2xl`, `rounded-3xl` | Controls, cards, large panels | | Matches |
| `shadow-sm` | Only on parts that float | | |

## Where the sheet is out of date

- **RDR-03** asks for a blue highlight with a border. The current rule is a neutral background and no border.
- **PRJ-02** lists a Reviewer role. The roles are owner, editor and viewer.
- **PRO-06** describes library toggles, which were removed.
- **SOC-02, DSC-03** conflict with the rule against casual social features. Likes (SOC-01) are allowed anywhere the owner wants them (2027-01-01).
- **NAV-10, RDR-01** name fixed colors such as `bg-white/85`. See Design tokens above.
- **NAV-03** asks for a bell in the header. Notifications are a place in the navigation, with one badge.
- **NAV-05** asks for a 240px or 64px rail. The live rail is 208px or 56px.

## Every row

| ID | Component | Status | Where | Note |
| --- | --- | --- | --- | --- |
| NAV-01 | Top Navigation Bar | Shared | `app/components/site-header.tsx` |  |
| NAV-02 | Floating Search Pill | Shared | `app/components/reference-search.tsx` | One search on every page |
| NAV-03 | Notification Bell & Unread Badge | Partly | `app/components/review-count-badge.tsx` | Mobile Notifications uses the bell and shared unread badge; desktop workspace uses Review and its count. Both lead to the review/notification route. |
| NAV-04 | Circular Avatar Menu | Shared | `app/components/profile-menu.tsx` |  |
| NAV-05 | Collapsible Left Side Navigation | Shared | `app/components/global-navigation-client.tsx` |  |
| NAV-06 | Fixed Mobile Bottom Navigation | Shared | `app/components/mobile-workspace-navigation.tsx` |  |
| NAV-07 | Mobile Header Actions Sheet | Shared | `app/components/mobile-header-actions.tsx` |  |
| NAV-08 | Brand / Project Switcher Dropdown | Shared | `app/components/workspace-project-context.tsx` |  |
| NAV-09 | Public Breadcrumbs | Shared | `app/components/public-breadcrumbs.tsx` |  |
| NAV-10 | Frosted Sticky Sub-Header | Shared | `app/components/sticky-chapter-header.tsx` | Reader only |
| NAV-11 | Section Divider | One place |  | Written as a border class where needed |
| HOM-01 | Hero / Quick-Start Banner | One place | `app/page.tsx` | The gallery named in the sheet is no longer used |
| HOM-02 | KPI & Status Summary Cards | Partly | `app/projects/[slug]/project-progress.tsx` | Project progress only |
| HOM-03 | Smooth Gradient Area Trend Chart | Not built |  |  |
| HOM-04 | Recently Accessed Horizontal Strip | Not built |  |  |
| HOM-05 | Suggested / Featured Projects Card | Shared | `app/components/public-recommendations.tsx` | AUS-350 candidate shares recommendations on public profile and project pages; nothing on the home page |
| HOM-06 | Empty-State Onboarding Card | Shared | `app/components/empty-state.tsx` | Five lists still write their own line; see Fix first |
| RDR-01 | Per-Chapter Sticky Push-Up Header + Options | Shared | `app/components/sticky-chapter-header.tsx` |  |
| RDR-02 | Parallel Original + English Verse Row | One place | `app/read/[book]/[chapter]/reader.tsx` | The project reader has its own row |
| RDR-03 | Verse Selection Highlight | One place | `app/read/[book]/[chapter]/reader.tsx` | Neutral by decision; the sheet still says blue with a border |
| RDR-04 | Commentary Pane / Mobile Bottom Sheet | One place | `app/projects/[slug]/commentary/[book]/[chapter]/studio-shell.tsx` |  |
| RDR-05 | Lemma / Cross-Reference Popover & Tabs | Shared | `app/components/word-study-tabs.tsx` |  |
| RDR-06 | Inline Footnote Marker & Tooltip Card | Shared | `app/components/manuscript-footnote-controls.tsx` |  |
| RDR-07 | Audio / Read-Aloud Control Bar | Not built |  |  |
| RDR-08 | Reading Progress Indicator | Not built |  |  |
| RDR-09 | Font-Size / Script / Density Controls | Shared | `app/components/reader-options.tsx` |  |
| RDR-10 | Reader Browser / Scripture Picker | Shared | `app/components/reader-browser.tsx` |  |
| RES-01 | Filter Pill Bar (+ Add Filter) | Partly | `app/research/resources/page.tsx` | Search, not a row of filters |
| RES-02 | Resource Directory Grid & List Card | One place | `app/research/resources/page.tsx` |  |
| RES-03 | Downloadable Pack / Bibliography Card | One place | `app/projects/[slug]/tools/document-list.tsx` | A project’s own sources; shown where project tools are on |
| RES-04 | Citation Copy Widget | Shared | `app/components/citation-insert.tsx` | Commentary, article and footnote editors |
| RES-05 | Search-Within-Resources Input | Shared | `app/components/search-field.tsx` |  |
| RES-06 | Pagination / Infinite Load Footer | Partly | `app/components/word-study-tabs.tsx` | Load more here; other lists use their own links |
| RES-07 | Tag / Tradition Badges | Shared | `app/components/neutral-pill.ts` |  |
| CMT-01 | Nested Comment Card | One place | `app/projects/[slug]/commentary/[book]/[chapter]/commentary-card.tsx` |  |
| CMT-02 | Reply Bubble (Neutral vs. Blue Tint) | Partly | `app/projects/[slug]/commentary/[book]/[chapter]/commentary-reply.tsx` |  |
| CMT-03 | Floating Rounded Composer Card | One place | `app/projects/[slug]/commentary/[book]/[chapter]/reply-composer.tsx` |  |
| CMT-04 | Mention Autocomplete | One place | `app/projects/[slug]/commentary/[book]/[chapter]/mention-textarea.tsx` | People only |
| CMT-05 | Resolve / Reopen Status Pill | Partly | `app/projects/[slug]/commentary/[book]/[chapter]/commentary-reply.tsx` |  |
| CMT-06 | Moderation / Flag Menu | Partly | `app/messages/[id]/conversation-actions.tsx` | Messages only; comments cannot be reported |
| CMT-07 | Review Notification Filter Item | One place | `app/review/notification-filters.tsx` |  |
| CMT-08 | Acknowledge / Action Chip | Not built |  |  |
| ART-01 | Article Header Block | Partly | `app/projects/[slug]/commentary/[book]/[chapter]/introductions/intro-panel.tsx` | No subtitle or reading time |
| ART-02 | Rich-Text Block Editor Toolbar | Shared | `app/components/editor-chrome.tsx` | One toolbar and card for every text editor |
| ART-03 | Scholarly Callout Block | Partly | `app/projects/[slug]/commentary/[book]/[chapter]/studio-editor.tsx` | Callout notes, not blocks inside an article |
| ART-04 | Pull-Quote & Scripture Embed Block | Partly | `app/projects/[slug]/commentary/[book]/[chapter]/article-reference-picker.tsx` | Links to articles and verses, not an embedded quote |
| ART-05 | Sticky Table of Contents Rail | Not built |  |  |
| ART-06 | Image / Figure Caption Block | Not built |  | Waiting on image storage (#283, #286) |
| ART-07 | Draft / Saved / Published Status Badge | Partly | `app/projects/[slug]/commentary/[book]/[chapter]/studio-editor-form.tsx` |  |
| ART-08 | Export Preview Card (PDF/JSON/KDP) | One place | `app/projects/[slug]/export/book-layout-preview.tsx` |  |
| PRJ-01 | Visibility Toggle Pill | One place | `app/projects/[slug]/project-publication.tsx` |  |
| PRJ-02 | Collaborator Row & Role Selector | One place | `app/projects/[slug]/access-fields.tsx` | Roles are owner, editor and viewer; there is no Reviewer role |
| PRJ-03 | Invite Collaborator Modal | One place | `app/projects/[slug]/direct-invite-form.tsx` |  |
| PRJ-04 | Slug / URL Editor with Copy Button | Partly | `app/projects/[slug]/project-public-page-link.tsx` |  |
| PRJ-05 | Project Icon Builder (Metadata & Neutral Label Selector) | Shared | `app/components/look-builder.tsx` | Same builder as PRO-04 |
| PRJ-06 | Versioning / Snapshot History Row | One place | `app/projects/[slug]/tools/history-tool.tsx` | Shown where project tools are on |
| PRJ-07 | JSON / Markdown Export Button | Partly | `app/projects/[slug]/backup-download.tsx` | A backup file; no Markdown |
| PRJ-08 | Danger Zone Archive / Delete Card | Partly | `app/projects/[slug]/remove-member.tsx` |  |
| PRO-01 | Public Profile Header | One place | `app/people/[handle]/page.tsx` |  |
| PRO-02 | Profile Editor Form Card | One place | `app/profile/profile-form.tsx` |  |
| PRO-03 | Avatar Uploader / Cropper | Not built |  | Waiting on image storage (#283) |
| PRO-04 | Avatar Builder | Shared | `app/components/look-builder.tsx` | Same builder as PRJ-05 |
| PRO-05 | Notification Filter Preferences | Partly | `app/messages/message-settings.tsx` | Who may message you; no choice per kind of notification |
| PRO-06 | Reading Default Toggles | Decided against |  | Library toggles were dropped: every text is open |
| PRO-07 | Sign-In / Registration Card | Shared | `app/components/social-auth-options.tsx` |  |
| PRO-08 | Password Strength / Verification / Reset Flow | Partly | `app/register/registration-form.tsx` | No strength meter |
| UI-01 | Button Family | Shared | `app/components/action-button.tsx` |  |
| UI-02 | Text Input, Textarea, Select & Combobox | Shared | `app/components/form-field.tsx` | With SelectMenu |
| UI-03 | Toggle, Checkbox & Radio Controls | Shared | `app/components/switch.tsx` |  |
| UI-04 | Tabs (Underline & Pill Variants) | Partly | `app/components/segment-class.ts` | One look; five copies of the keyboard handling |
| UI-05 | Mobile Bottom Sheet | Shared | `app/components/dialog-surface.ts` | Uses `sheetSurfaceClass` |
| UI-06 | Desktop Anchored Popover & Modal Dialog | Shared | `app/components/modal-dialog.tsx` | Menus and cards use `anchoredSurfaceClass` |
| UI-07 | Persistent Actionable Toast | Shared | `app/components/action-toast.tsx` |  |
| UI-08 | Pending / aria-busy & Skeleton States | Shared | `app/components/skeleton.tsx` |  |
| UI-09 | Error / Status Notice Banner | Shared | `app/components/status-notice.tsx` |  |
| UI-10 | Tooltip / Help Popover | Shared | `app/components/help-popover.tsx` |  |
| UI-11 | Chips & Status Badges | Shared | `app/components/neutral-pill.ts` |  |
| THM-01 | Reader Theme Switcher (Light / Sepia / Dark) | Shared | `app/components/reader-options.tsx` |  |
| THM-02 | Forced-Colors / High-Contrast Override Layer | Partly | `app/globals.css` | Not checked on every screen |
| CMD-01 | Command Palette Dialog (Cmd+K / Ctrl+K) | Partly | `app/components/scripture-search-dialog.tsx` | Texts and resources; no actions or settings |
| CMD-02 | Recent Jumps & Fuzzy Result Row | Not built |  |  |
| COL-01 | Inline Suggestion / Tracked-Changes Card | Not built |  |  |
| COL-02 | Word-Level Diff Span (Insert / Delete) | One place | `app/projects/[slug]/tools/wording-comparison.tsx` |  |
| COL-03 | Batch Accept / Reject Toolbar | Not built |  |  |
| BIDI-01 | BiDi Inline Isolate (&lt;bdi dir="auto">) | One place |  | Written inline as bdi |
| BIDI-02 | Niqqud / Cantillation-Safe Verse Block | Shared | `app/globals.css` |  |
| BIDI-03 | Clean-Text Copy Stripper | Not built |  |  |
| GRP-01 | Shared Reading-Plan Progress Card | Not built |  |  |
| GRP-02 | Live Presence Avatar Stack & Typing Chip | Not built |  |  |
| GRP-03 | Group Schedule / Meeting Card | Not built |  |  |
| GRP-04 | Report / Block / Mute Modal | One place | `app/messages/[id]/conversation-actions.tsx` | Report, block and mute in messages; block on profiles |
| GRP-05 | Moderator Review Queue Item | Partly | `app/admin/page.tsx` | Message reports only |
| EXP-01 | Print / PDF & KDP Preview Wrapper | One place | `app/projects/[slug]/export/book-layout-preview.tsx` |  |
| EXP-02 | Offline / Reconnect Top Banner | Not built |  |  |
| EXP-03 | Local Draft Auto-Save Sync Indicator | Partly | `app/projects/[slug]/commentary/[book]/[chapter]/studio-editor-form.tsx` | Drafts stay on the device; no syncing status |
| EXP-04 | Empty-Search & Rate-Limit Recovery Card | Not built |  |  |
| WRD-01 | Inline Clickable Word Card Trigger | Shared | `app/components/word-study.tsx` |  |
| WRD-02 | Word Card Popover / Drawer / Sheet | Shared | `app/components/word-study-tabs.tsx` |  |
| WRD-03 | Mini Interlinear Word Card Grid | Shared | `app/components/use-interlinear.ts` |  |
| WRD-04 | Word Card Comparison Tray | Not built |  |  |
| WRD-05 | Vocabulary / Flashcard Review Card | Not built |  |  |
| SOC-01 | Like / Upvote Button & Count | Partly | `app/components/project-announcement-discussion.tsx` | Live on project announcements (#461); built for published commentary and articles, off (#271). Likes are allowed anywhere the owner wants them |
| SOC-02 | Emoji Reaction Picker & Chip Bar | Decided against |  | Conflicts with the rule against casual social features |
| SOC-03 | Bookmark / Save-to-Collection | One place | `app/research/saved-passages/saved-passages.tsx` | Saved passages; no named collections |
| SOC-04 | Follow / Follower Button & List Row | One place | `app/people/[handle]/follow-profile.tsx` |  |
| SOC-05 | Scholar / Contributor / Verified Badges | Partly | `app/components/profile-badges.tsx` | Founder, staff, VIP and Pro only |
| SOC-06 | Rich Share Sheet | Partly | `app/components/published-work-share.tsx` | No embed |
| RT-01 | Live Multi-Cursor & Block-Lock Indicator | Not built |  |  |
| RT-02 | Edit Conflict Resolution Card | Partly | `app/projects/[slug]/commentary/[book]/[chapter]/commentary-order.tsx` | Refuses to overwrite and asks to reload; no merge |
| RT-03 | Comment Thread Pinning & Resolved Archive | Partly | `app/projects/[slug]/commentary/[book]/[chapter]/commentary-reply.tsx` | Resolve, no pinning |
| RT-04 | Side-by-Side Version Compare & Merge View | Partly | `app/projects/[slug]/tools/wording-comparison.tsx` | No merge |
| RT-05 | Undo / Redo Timeline Scrubber | Not built |  |  |
| SCH-01 | 3+ Parallel Translation / Manuscript Pane | Partly | `app/components/public-translation-choice.tsx` | One comparison at a time (#383) |
| SCH-02 | Concordance Results with KWIC | One place | `app/search/concordance/results.tsx` |  |
| SCH-03 | Historical Timeline & Map Embed Card | One place | `app/research/maps-timelines/workspace.tsx` |  |
| SCH-04 | Visual Cross-Reference Graph Explorer | Not built |  |  |
| SCH-05 | Color-Coded Verse Highlight & Margin Notes | Partly | `app/components/personal-reading-marks.tsx` | Four highlight colors; notes are in private notebooks |
| MED-01 | Synchronized Read-Aloud Player | Not built |  |  |
| MED-02 | Voice-Note / Dictation Recorder | Not built |  |  |
| MED-03 | Embedded Lecture / Podcast Player Card | Not built |  |  |
| MED-04 | Live Study-Group Room Card | Not built |  |  |
| DSC-01 | Full /notifications Inbox | Partly | `app/review/page.tsx` | No digests or thread muting |
| DSC-02 | Community / "For You" Discovery Feed | Not built |  |  |
| DSC-03 | Opt-in Reading Streak / Milestone Card | Decided against |  | Conflicts with the rule against casual social features |
| MKT-01 | Paid Commentary / Course Storefront Card | Not built |  |  |
| MKT-02 | Creator Payout & Analytics Dashboard Card | Not built |  |  |
| MKT-03 | Institutional SSO, Org Switcher & Seats Table | Not built |  |  |
| MKT-04 | Custom-Domain & White-Label Settings | Not built |  |  |
| MKT-05 | Developer API Keys, Webhooks & Usage Logs | Not built |  |  |
| MKT-06 | Trust & Safety Admin Console + Appeals | Partly | `app/admin/page.tsx` | Message reports only; no appeals |
| SYS-01 | Drag-and-Drop Data Import Wizard | Partly | `app/projects/[slug]/import/import-review-client.tsx` | Spreadsheet, Word and backup files; each has its own screen |
| SYS-02 | Full UI Shell RTL Mirroring Layer | Partly |  | Checked on some screens only |
| SYS-03 | Keyboard-Shortcut Cheatsheet Modal (?) | Partly | `app/help/keyboard-shortcuts/page.tsx` | A page, not a pop-up |
| SYS-04 | GDPR Data Export & Account Deletion Flow | Partly | `app/help/data-deletion/page.tsx` | By email request |
| SYS-05 | Privacy Consent Bar & Beta Flag Toggles | Shared | `app/components/analytics-preferences.tsx` |  |
| NAV-12 | Left Rail Edge Pullout Handle | Shared | `app/components/expand-collapse.tsx` |  |
| RDR-11 | Right Panel Edge Pullout Handle & Floating Tab | One place | `app/projects/[slug]/commentary/[book]/[chapter]/studio-shell.tsx` |  |
