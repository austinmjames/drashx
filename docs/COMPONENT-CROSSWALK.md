# Components sheet compared with the code (#496)

Compared on December 24, 2026 with **DrashX Components Library Spec Sheet** in Google Drive, tab Components, cells A1:N138 (137 components), last changed December 23, 2026. Design rules: [STYLE-GUIDE.md](STYLE-GUIDE.md). List of what is in the code: [COMPONENTS.md](COMPONENTS.md).

Read from the code, not by viewing every screen. "Not built" means no matching code was found. The sheet is a proposal: a row here is not approval to build it.

| Status | Meaning | Rows |
| --- | --- | --- |
| Shared | A shared part exists; use it | 36 |
| One place | Built, but inside one screen or copied | 28 |
| Partly | Some of the row is built | 33 |
| Not built | No matching code | 37 |
| Decided against | A later decision rules it out | 3 |

## Fix first

These are patterns the app already repeats. Do one at a time and change no other styling with it.

1. **Switch** (UI-03): done, except the one in `reader-options.tsx`. Use `Switch` in forms and settings.
2. **Tabs** (UI-04): five tab lists, in `ProjectIconBuilder.tsx`, `word-study-tabs.tsx`, `intro-panel.tsx`, `custom-avatar-builder.tsx` and `settings-segments.tsx`. Share the keyboard handling and look.
3. **Dialogs** (UI-06): every dialog, sheet and menu now takes its look from `app/components/dialog-surface.ts`. Only the export studio's side panel keeps its own, because it is a docked panel.
4. **Text boxes** (UI-02): done.
5. **Empty message** (HOM-06): each screen words and styles its own. Make one with a line of text and one action.
6. **Copy button** (PRJ-04, SOC-06): seven files call the clipboard themselves. Extend `copy-link.tsx`.
7. **Load more** (RES-06): one shared control with a retry.

## Where the sheet is out of date

- **RDR-03** asks for a blue highlight with a border. The current rule is a neutral background and no border.
- **PRJ-02** lists a Reviewer role. The roles are owner, editor and viewer.
- **PRO-06** describes library toggles, which were removed.
- **SOC-01, SOC-02, DSC-03** go beyond the approved exception for likes on project announcements.
- **NAV-10, RDR-01** name fixed colors such as `bg-white/85`. Use the shared color roles instead.

## Every row

| ID | Component | Status | Where | Note |
| --- | --- | --- | --- | --- |
| NAV-01 | Top Navigation Bar | Shared | `app/components/site-header.tsx` |  |
| NAV-02 | Floating Search Pill | Shared | `app/components/reference-search.tsx` | One search on every page |
| NAV-03 | Notification Bell & Unread Badge | Partly | `app/components/review-count-badge.tsx` | Replaced by the Review badge; no separate bell |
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
| HOM-05 | Suggested / Featured Projects Card | Not built |  |  |
| HOM-06 | Empty-State Onboarding Card | One place |  | Each screen writes its own empty message |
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
| RES-03 | Downloadable Pack / Bibliography Card | Not built |  |  |
| RES-04 | Citation Copy Widget | Partly | `app/components/citation-picker.tsx` | Built, but no screen uses it (#156) |
| RES-05 | Search-Within-Resources Input | Shared | `app/components/research-search-action.tsx` |  |
| RES-06 | Pagination / Infinite Load Footer | Partly | `app/components/word-study-tabs.tsx` | Load more here; other lists use their own links |
| RES-07 | Tag / Tradition Badges | Shared | `app/components/neutral-pill.ts` |  |
| CMT-01 | Nested Comment Card | One place | `app/projects/[slug]/commentary/[book]/[chapter]/commentary-card.tsx` |  |
| CMT-02 | Reply Bubble (Neutral vs. Blue Tint) | Partly | `app/projects/[slug]/commentary/[book]/[chapter]/commentary-reply.tsx` |  |
| CMT-03 | Floating Rounded Composer Card | One place | `app/projects/[slug]/commentary/[book]/[chapter]/reply-composer.tsx` |  |
| CMT-04 | Mention Autocomplete | One place | `app/projects/[slug]/commentary/[book]/[chapter]/mention-textarea.tsx` | People only |
| CMT-05 | Resolve / Reopen Status Pill | Partly | `app/projects/[slug]/commentary/[book]/[chapter]/commentary-reply.tsx` |  |
| CMT-06 | Moderation / Flag Menu | Partly | `app/people/[handle]/block-profile.tsx` | Block and message reports; comments cannot be reported |
| CMT-07 | Review Notification Filter Item | One place | `app/review/notification-filters.tsx` |  |
| CMT-08 | Acknowledge / Action Chip | Not built |  |  |
| ART-01 | Article Header Block | Partly | `app/projects/[slug]/commentary/[book]/[chapter]/introductions/intro-panel.tsx` | No subtitle or reading time |
| ART-02 | Rich-Text Block Editor Toolbar | One place | `app/projects/[slug]/commentary/[book]/[chapter]/studio-editor.tsx` |  |
| ART-03 | Scholarly Callout Block | Partly | `app/projects/[slug]/commentary/[book]/[chapter]/studio-editor.tsx` | Callout notes, not blocks inside an article |
| ART-04 | Pull-Quote & Scripture Embed Block | Partly | `app/projects/[slug]/commentary/[book]/[chapter]/article-reference-picker.tsx` | Links to articles and verses, not an embedded quote |
| ART-05 | Sticky Table of Contents Rail | Not built |  |  |
| ART-06 | Image / Figure Caption Block | Not built |  | Waiting on image storage (#283, #286) |
| ART-07 | Draft / Saved / Published Status Badge | Partly | `app/projects/[slug]/commentary/[book]/[chapter]/studio-editor.tsx` |  |
| ART-08 | Export Preview Card (PDF/JSON/KDP) | One place | `app/projects/[slug]/export/book-layout-preview.tsx` |  |
| PRJ-01 | Visibility Toggle Pill | One place | `app/projects/[slug]/project-publication.tsx` |  |
| PRJ-02 | Collaborator Row & Role Selector | One place | `app/projects/[slug]/access-fields.tsx` | Roles are owner, editor and viewer; there is no Reviewer role |
| PRJ-03 | Invite Collaborator Modal | One place | `app/projects/[slug]/direct-invite-form.tsx` |  |
| PRJ-04 | Slug / URL Editor with Copy Button | Partly | `app/projects/[slug]/project-public-page-link.tsx` |  |
| PRJ-05 | Project Icon Builder (Metadata & Neutral Label Selector) | Shared | `app/components/project-icon/ProjectIconBuilder.tsx` |  |
| PRJ-06 | Versioning / Snapshot History Row | One place | `app/projects/[slug]/tools/history-tool.tsx` | Off until its migration is applied |
| PRJ-07 | JSON / Markdown Export Button | Partly | `app/projects/[slug]/export/studio.tsx` |  |
| PRJ-08 | Danger Zone Archive / Delete Card | Partly | `app/projects/[slug]/remove-member.tsx` |  |
| PRO-01 | Public Profile Header | One place | `app/people/[handle]/page.tsx` |  |
| PRO-02 | Profile Editor Form Card | One place | `app/profile/profile-form.tsx` |  |
| PRO-03 | Avatar Uploader / Cropper | Not built |  | Waiting on image storage (#283) |
| PRO-04 | Avatar Builder | Shared | `app/components/gemini-avatar-art.tsx` |  |
| PRO-05 | Notification Filter Preferences | Partly | `app/components/analytics-preferences.tsx` | Analytics choice only |
| PRO-06 | Reading Default Toggles | Decided against |  | Library toggles were dropped: every text is open |
| PRO-07 | Sign-In / Registration Card | Shared | `app/components/social-auth-options.tsx` |  |
| PRO-08 | Password Strength / Verification / Reset Flow | Partly | `app/register/registration-form.tsx` | No strength meter |
| UI-01 | Button Family | Shared | `app/components/action-button.tsx` |  |
| UI-02 | Text Input, Textarea, Select & Combobox | Shared | `app/components/form-field.tsx` | With SelectMenu |
| UI-03 | Toggle, Checkbox & Radio Controls | Shared | `app/components/switch.tsx` | The reader options switch still to move |
| UI-04 | Tabs (Underline & Pill Variants) | One place |  | Five separate tab lists |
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
| GRP-04 | Report / Block / Mute Modal | One place | `app/people/[handle]/block-profile.tsx` | Reports are in messages only |
| GRP-05 | Moderator Review Queue Item | Partly | `app/admin/page.tsx` | Message reports only |
| EXP-01 | Print / PDF & KDP Preview Wrapper | One place | `app/projects/[slug]/export/book-layout-preview.tsx` |  |
| EXP-02 | Offline / Reconnect Top Banner | Not built |  |  |
| EXP-03 | Local Draft Auto-Save Sync Indicator | Partly | `app/projects/[slug]/commentary/[book]/[chapter]/studio-editor.tsx` | Drafts stay on the device; no syncing status |
| EXP-04 | Empty-Search & Rate-Limit Recovery Card | Not built |  |  |
| WRD-01 | Inline Clickable Word Card Trigger | Shared | `app/components/word-study.tsx` |  |
| WRD-02 | Word Card Popover / Drawer / Sheet | Shared | `app/components/word-study-tabs.tsx` |  |
| WRD-03 | Mini Interlinear Word Card Grid | Shared | `app/components/use-interlinear.ts` |  |
| WRD-04 | Word Card Comparison Tray | Not built |  |  |
| WRD-05 | Vocabulary / Flashcard Review Card | Not built |  |  |
| SOC-01 | Like / Upvote Button & Count | Partly | `app/components/project-announcement-discussion.tsx` | Project announcements only, by decision (#461) |
| SOC-02 | Emoji Reaction Picker & Chip Bar | Decided against |  | Conflicts with the rule against casual social features |
| SOC-03 | Bookmark / Save-to-Collection | Not built |  |  |
| SOC-04 | Follow / Follower Button & List Row | One place | `app/people/[handle]/follow-profile.tsx` |  |
| SOC-05 | Scholar / Contributor / Verified Badges | Not built |  |  |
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
| SCH-05 | Color-Coded Verse Highlight & Margin Notes | Not built |  |  |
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
| SYS-01 | Drag-and-Drop Data Import Wizard | Partly | `app/projects/[slug]/import/import-review-client.tsx` | Spreadsheet import only |
| SYS-02 | Full UI Shell RTL Mirroring Layer | Partly |  | Checked on some screens only |
| SYS-03 | Keyboard-Shortcut Cheatsheet Modal (?) | Partly | `app/help/keyboard-shortcuts/page.tsx` | A page, not a pop-up |
| SYS-04 | GDPR Data Export & Account Deletion Flow | Partly | `app/help/data-deletion/page.tsx` | By email request |
| SYS-05 | Privacy Consent Bar & Beta Flag Toggles | Shared | `app/components/analytics-preferences.tsx` |  |
| NAV-12 | Left Rail Edge Pullout Handle | Shared | `app/components/sidebar-edge-toggle.tsx` |  |
| RDR-11 | Right Panel Edge Pullout Handle & Floating Tab | One place | `app/projects/[slug]/commentary/[book]/[chapter]/studio-shell.tsx` |  |
