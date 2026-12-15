# DrashX changelog

Handoff for GrokBot (DrashX). Product priority and acceptance criteria live in [ROADMAP.md](ROADMAP.md) and the linked milestone specs. This log separates production releases from work that still needs a release or follow-up. Add entries newest first, with PR links, what changed, and how it was verified. Do not include private deployment credentials or user data.

## December 15, 2026

### Reader, project studio, and QA
- Touching a verse number no longer draws a box around it, including after the mobile commentary sheet returns focus. The gray verse highlight remains; keyboard navigation still shows a focus indicator.
- [#104](https://github.com/austinmjames/drashx/pull/104): Added a single collapsed Pro preview in project details instead of seven upgrade cards. It distinguishes tools available now from planned features, with one plan comparison link. Pricing now explains that the proposed tiers do not restrict current access. No checkout, entitlement, or role changes.
- [#101](https://github.com/austinmjames/drashx/pull/101): Added the web app manifest and 192px/512px icons using the same supplied DX mark already in the header, favicon, and touch icon. Documented which assets to use. No homepage redesign or offline-reading changes.
- [#18](https://github.com/austinmjames/drashx/pull/18): Removed the redundant personal project record from Attributions, both on the page and in the existing non-acceptance database document. Preserved third-party credit and license text, the document version, and legal acceptance requirements. Migration: `20261215053000_remove_attributions_project_record.sql`.
- [#105](https://github.com/austinmjames/drashx/pull/105): Keep a neutral highlight on the selected word until the lexicon card or phone sheet is dismissed. Returning focus does not reopen the card or take focus from another control. Includes desktop light/dark and phone interaction coverage.
- [#22](https://github.com/austinmjames/drashx/pull/22): The shared reader now uses the configured base translation first and falls back per verse when it is blank or missing. Regression coverage exercises precedence, partial coverage, whitespace, and no available translation. Restored the roadmap, milestone 1 spec, and changelog accidentally emptied in #20.
- [#20](https://github.com/austinmjames/drashx/pull/20): Shipped matching Material 3 loading placeholders for Projects list, detail, creation, and Invite; aligned Browse. Verified slow-response fixtures at 390px and 1280px. Other loading surfaces remain in #002.
- [#21](https://github.com/austinmjames/drashx/pull/21): Published the keyboard shortcut guide and linked both guides from Settings → Need Help. Verified the listed theme/layout keyboard chords against the shipped interface.

- [#126](https://github.com/austinmjames/drashx/pull/126): Added drag-to-reorder for commentary on a verse, with keyboard arrows and existing menu actions as alternatives. The server applies each order atomically and keeps it scoped to the authorized project and verse.
- Make reply writes discoverable with a visible Post reply action and Save reply for edits. Successful changes show a brief bottom toast, including on the phone’s commentary panel, rather than a persistent success box.
- Commentary can expand to fill its pane without losing the draft. Formatting and Add footnote remain at the top; desktop scripture remains visible.
- [#124](https://github.com/austinmjames/drashx/pull/124): Began the site-wide Material 3 application redesign with paired light/dark color roles, Roboto UI typography, filled/tonal buttons, a Material app bar and navigation, and revised reader, project, account and settings surfaces. Commentary actions moved into the card overflow; replies stay private in compact threads. The homepage redesign is intentionally last, with its existing content and captures intact.
- [#19](https://github.com/austinmjames/drashx/pull/19): Published the User Guide for the shared reader, top-bar project menu, same-passage creation, translation editing and commentary permissions. Help-menu links remain separate.
- The home page shows Start writing to reopen the last authorized project and passage in this browser. View-only members see Open project; people without a project see Start a project.
- Simplified the top bar to the DX mark, verse search, and an icon-led projects dropdown with switching and creation. Desktop retains a separate Profile icon for account options. Reader chapter and view settings stay in their own toolbar.
- Unified the scripture and commentary reader: both use the same chapter picker, preferences and Hebrew/Greek presentation. Selecting a verse applies only a subtle gray background and opens commentary. The inline pencil stays next to English for authorized editors. The separate Public reader option is gone; existing passage links work, and users without a project can create one from the selected verse.

- [#120](https://github.com/austinmjames/drashx/pull/120): Added a visible Project label on narrow reader screens; removed the extra clock-based database probe on successful chapter reads while preserving committed-text fallback. Fixed a homepage lint error. Verified main build, keyboard focus restoration, and viewport checks from 320 to 1280px.
- [#119](https://github.com/austinmjames/drashx/pull/119): Switch between public reading and an authorized project without losing the passage. Open, search, and browse all available books; no book setup before creating or using a project. Kept existing project/book data and scoped write permissions. Verified phone/desktop fixtures, database role checks, and the live production deployment. Migration: `20261215150000_project_reader_all_books.sql`. Export selection is still open.
- [#118](https://github.com/austinmjames/drashx/pull/118): The verse card opens commentary independently of its inline edit control. The pencil edits translation in place. Commentary has title/body/footnote controls and an Advanced gear for type and ending verse. Verified phone/tablet/desktop paths and production.
- [#117](https://github.com/austinmjames/drashx/pull/117), [#114](https://github.com/austinmjames/drashx/pull/114), [#113](https://github.com/austinmjames/drashx/pull/113): Shipped an explicit hierarchical Hebrew-first book picker and zero defaults. The required creation step was subsequently removed by #119; reuse the hierarchy for explicit export selection rather than restoring the creation step.
- [#116](https://github.com/austinmjames/drashx/pull/116): Added labeled iOS-style phone tabs, active states, and safe-area spacing. Verified the commentary drawer still opens and the main deployment passed.
- [#115](https://github.com/austinmjames/drashx/pull/115): Shipped desktop scripture/commentary panes and a phone slide-over, rich commentary, gray brace footnote markers, and inline project English. Added private avatar/initials replies: only the reply author can edit; the author or project owner can delete; only the commentary author can resolve/reopen. Verified role fixtures and launch. Migration: `20261215140000_project_reader_studio.sql`.
- [#111](https://github.com/austinmjames/drashx/pull/111) and [#110](https://github.com/austinmjames/drashx/pull/110): Fixed a project creation sequencing failure without loosening access. Prominent labeled notices now use red error, green success, and orange warning icons. Verified mobile creation and did not change production database permissions.
- [#109](https://github.com/austinmjames/drashx/pull/109) and [#107](https://github.com/austinmjames/drashx/pull/107): Refreshed reader/chapter picker and browsing; enabled basic project creation and per-verse edits on phones without moving bulk or member administration off desktop. Verified responsive flows, keyboard behavior, and live deployments.
- [#91](https://github.com/austinmjames/drashx/pull/91) and [#90](https://github.com/austinmjames/drashx/pull/90): Shipped the original layered commentary/footnote persistence and project English overrides with reseed protection; verified role-scoped database behavior before release.

### Public pages, navigation, and text coverage

- The Material 3 audit now checks for fewer steps, clearer action hierarchy, and contextually useful controls. Removed a repeated project hint and hid unavailable reorder actions.
- [#125](https://github.com/austinmjames/drashx/pull/125): Applied Material 3 surfaces to pricing, legal/acceptance, invites, text discovery, word study, footer, and status notices without changing legal copy, billing, or permissions. The homepage’s existing design is unchanged.
- Moved Supabase session initialization to the actual request boundary so authenticated prefetches no longer emit the prerender timing warning.
- Replaced the homepage’s illustrative reader frame with desktop and dark-mode phone product screenshots, captured against isolated fictional commentary. A restrained blue tint frames the images only. Reader view settings and familiar commentary controls use icons with hover and accessible labels.
- [#121](https://github.com/austinmjames/drashx/pull/121): Simplified the public catalog to one list of available collections and removed personal-library controls, reset prompts, and redundant signup/profile fields. Existing text links and stored legacy data are preserved. Public browsing no longer reads account library preferences.

- [#112](https://github.com/austinmjames/drashx/pull/112): Unified pricing, legal, and shared shell styling. Existing prices, terms, and consent behavior did not change. Verified responsive links/layouts and production.
- [#108](https://github.com/austinmjames/drashx/pull/108) and [#106](https://github.com/austinmjames/drashx/pull/106): Shipped the Apple-inspired landing page, supplied responsive DX mark, favicon and touch icon, plus shared icon-led login/registration. The initial illustrative reader panel was later replaced by real screenshots.
- [#99](https://github.com/austinmjames/drashx/pull/99): Added nested section reader infrastructure. Production migration verified; additional corpus imports were not part of the release.
- QA cadence: full QA and iOS design review after every 20 PRs merged to main. Review duplicate destinations, unnecessary form fields, and misleading access controls. A full audit does not replace targeted release verification.

### Export

- [#93](https://github.com/austinmjames/drashx/pull/93): Stacked KDP PDF export now chooses published books and ranges explicitly at export. Older book picks are preserved as defaults when available; an empty set cannot silently become the whole canon. Added responsive Material controls and validated the five trim sizes and a browser-assisted preview from a book not previously attached to the project. This release does not add facing layouts.

### Still open
- Align the public privacy copy with retired library personalization in a separately reviewed legal update. This catalog change does not amend the legal text or trigger re-acceptance.

- Facing layouts, additional print acceptance, and larger bookmaking features remain separate from the stacked export.
- Continue the remaining site-wide design review. Public corpus imports, expanded release media/brand distribution, and the remaining advanced commentary/export acceptance are separate work.
