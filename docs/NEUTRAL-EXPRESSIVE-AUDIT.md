# Component-first audit · 79-route inventory and verified coverage

Owner direction Dec 24, 23:31–23:32 CT; canonical [#332](https://github.com/austinmjames/drashx/issues/332). Exact audit snapshot **43e95b14caadc6936785da6b8e69342a715ffa1b (#617)**: 79 route templates, 136 shared files and 240 distinct route-local control review candidates. See [static route/component graph](qa/route-component-audit-2026-12-25.md). A candidate is not a confirmed defect. These are in-progress local verification results, not a live release or whole-site pass certificate. Requalify later PRs and dynamic route states before release. See [visual reference](../design/neutral-expressive-reference.html).

## Shared-first gate

- [ ] Confirm reusable components: Button/AddAction, neutral pill/badge, field/select, switch, segmented control/tabs, status notice/toast, shared ButtonProgress/IconAction, FormLock and FormPending, menu/dialog/sheet, skeleton/pending, semantic icons, PageHeader, navigation, ExpandCollapse (edge/pane), empty state, copy/share and pagination. Fix the shared primitive before adopting it on pages. Never create a competing local style.
- [ ] Reconcile the 137-row component crosswalk (36 shared, 28 one-place, 33 partial, 37 not built, 3 decided against on #589). Mark gaps honestly; new module/variant only when approved functionality requires it. Do not implement proposed unused features simply to fill a spreadsheet.
- [ ] Record actual component names/imports, legacy variants and deliberate exceptions. Prefer one route at a time. Existing shared implementation is not necessarily visually correct.
- [ ] At each route, capture light/dark/sepia at 320, 390, 768, 1280; task-based interaction and close/focus, keyboard/touch, RTL/diacritics, pending/error/empty/disabled/permission states, accessibility and no sideways overflow. Test long labels and zoom; verify real iPhone Safari viewport where available. Add a synthetic harness entry or actual protected browser case, not just screenshots.
- [ ] Verify neutral passive/selection chrome, blue only for true primary action/link/focus, compact density with >=44px targets, red outline error icon with message, orange warning as needed; no duplicate labels or excessive steps. Keep reading content opaque, glass only for floating controls. QA screenshots should show the user task and demonstrate click acknowledgment, saved state, undo or confirmation when required.

## Route templates — all require visual and interaction verification against final exact implementation

| Route | Workstream | Status |
| --- | --- | --- |
| `/account/details` | Settings/Profile/Auth #428 | Planned / requalify |
| `/account` | Settings/Profile/Auth #428 | Planned / requalify |
| `/admin` | Admin #430 | Planned / requalify |
| `/browse/[[...path]]` | Reader/Library #427 | Planned / requalify |
| `/browse/verse-of-the-day/[date]` | Reader/Library #427 | Planned / requalify |
| `/browse/verse-of-the-day` | Reader/Library #427 | Planned / requalify |
| `/changelog` | Public pages | Planned / requalify |
| `/community-intent` | Public pages | Planned / requalify |
| `/for/authors` | Public pages | Planned / requalify |
| `/for/readers` | Public pages | Planned / requalify |
| `/for/translators` | Public pages | Planned / requalify |
| `/help/data-deletion` | Public pages | Planned / requalify |
| `/help/import-guide` | Public pages | Planned / requalify |
| `/help/keyboard-shortcuts` | Public pages | Planned / requalify |
| `/help/user-guide` | Public pages | Planned / requalify |
| `/invite/[token]` | Settings/Profile/Auth #428 | Planned / requalify |
| `/join` | Settings/Profile/Auth #428 | Planned / requalify |
| `/legal/[slug]` | Public pages | Planned / requalify |
| `/legal/accept` | Settings/Profile/Auth #428 | Planned / requalify |
| `/library` | Reader/Library #427 | Planned / requalify |
| `/login` | Settings/Profile/Auth #428 | Planned / requalify |
| `/messages/[id]` | Settings/Profile/Auth #428 | Planned / requalify |
| `/messages/new` | Settings/Profile/Auth #428 | Planned / requalify |
| `/messages` | Settings/Profile/Auth #428 | Planned / requalify |
| `/` | Public pages | Planned / requalify |
| `/people/[handle]` | Public pages | Planned / requalify |
| `/pricing` | Public pages | Planned / requalify |
| `/profile/credits` | Settings/Profile/Auth #428 | Planned / requalify |
| `/profile` | Settings/Profile/Auth #428 | Planned / requalify |
| `/profile/publications` | Settings/Profile/Auth #428 | Planned / requalify |
| `/profile/shares` | Settings/Profile/Auth #428 | Planned / requalify |
| `/profile/view` | Settings/Profile/Auth #428 | Planned / requalify |
| `/projects/[slug]/articles/import` | Authoring #313 | Word import pure tests passed; route and RBAC requalification pending |
| `/projects/[slug]/articles` | Authoring #313 | Planned / requalify |
| `/projects/[slug]/commentary/[book]/[chapter]/introductions/[article]` | Authoring #313 | Planned / requalify |
| `/projects/[slug]/commentary/[book]/[chapter]` | Authoring #313 | Planned / requalify |
| `/projects/[slug]/english/[book]/[chapter]` | Authoring #313 | Planned / requalify |
| `/projects/[slug]/export` | Publishing #429 | Planned / requalify |
| `/projects/[slug]/find-replace` | Authoring #313 | Planned / requalify |
| `/projects/[slug]/import` | Publishing #429 | Planned / requalify |
| `/projects/[slug]/link-share/[kind]/[sourceId]` | Publishing #429 | Planned / requalify |
| `/projects/[slug]/link-share` | Publishing #429 | Planned / requalify |
| `/projects/[slug]/maps` | Authoring #313 | Planned / requalify |
| `/projects/[slug]` | Authoring #313 | Planned / requalify |
| `/projects/[slug]/publication/[kind]/[sourceId]` | Publishing #429 | Planned / requalify |
| `/projects/[slug]/publication` | Publishing #429 | Planned / requalify |
| `/projects/[slug]/research-publication/[kind]/[id]` | Authoring #313 | Planned / requalify |
| `/projects/[slug]/sections/[work]/[[...segments]]` | Authoring #313 | Planned / requalify |
| `/projects/[slug]/timelines` | Authoring #313 | Planned / requalify |
| `/projects/[slug]/tools/[tool]` | Authoring #313 | Planned / requalify |
| `/projects/[slug]/tools` | Authoring #313 | Planned / requalify |
| `/projects/import` | Publishing #429 | Planned / requalify |
| `/projects/new` | Authoring #313 | Planned / requalify |
| `/projects` | Authoring #313 | Planned / requalify |
| `/published-projects/[publicId]` | Public pages | Planned / requalify |
| `/published-research/[publicId]` | Public pages | Planned / requalify |
| `/published-works/[publicId]` | Public pages | Planned / requalify |
| `/read/[book]/[chapter]/[verse]` | Reader/Library #427 | Planned / requalify |
| `/read/[book]/[chapter]` | Reader/Library #427 | Planned / requalify |
| `/read` | Reader/Library #427 | Planned / requalify |
| `/read/sections/[work]/[[...segments]]` | Reader/Library #427 | Planned / requalify |
| `/read/sections` | Reader/Library #427 | Planned / requalify |
| `/register/check-email` | Settings/Profile/Auth #428 | Planned / requalify |
| `/register` | Settings/Profile/Auth #428 | Planned / requalify |
| `/research/hadith/[[...id]]` | Reader/Library #427 | Planned / requalify |
| `/research/maps-timelines` | Reader/Library #427 | Planned / requalify |
| `/research/passages` | Reader/Library #427 | Planned / requalify |
| `/research/panels` | Reader/Library #427 | Planned / requalify |
| `/research/people-places/[entityId]` | Reader/Library #427 | Planned / requalify |
| `/research/people-places` | Reader/Library #427 | Planned / requalify |
| `/research/resources` | Reader/Library #427 | Planned / requalify |
| `/research/topics/[id]` | Reader/Library #427 | Planned / requalify |
| `/research/topics` | Reader/Library #427 | Planned / requalify |
| `/research/words` | Reader/Library #427 | Planned / requalify |
| `/review` | Authoring #313 | Planned / requalify |
| `/review/project-updates` | Authoring #313 | Planned / requalify |
| `/search/concordance` | Reader/Library #427 | Planned / requalify |
| `/settings` | Settings/Profile/Auth #428 | Planned / requalify |
| `/shared-works/[publicId]` | Public pages | Planned / requalify |

## Verified local interaction coverage (Dec 25, 2026)

These groups were exercised on exact source snapshots in disposable local fixtures. Every group below still needs retest against the final combined release; no hosted data was used. No Safari sign-off is implied.

| Area | Actual evidence | Remaining |
| --- | --- | --- |
| Settings, Profile, Projects | Four settings tabs; profile disclosure/preview and privacy selected-field rules; project details/People/Settings; religion/base edition saves, lock race, viewer permission; 320/390/768/1280. | #616 shared form selector pending/unchanged save; deeper account/security flow. |
| Project tools | All 9 tool routes × 4 widths, viewer history denial; Outline saves preserve late draft, language autosave queues latest text, alignment pending/stale/retry, chapter/verse approval transitions. #617 document-list delayed failure/retry and locked inputs all 9 cells. | #617 keyboard restoration after failed submit; protected QA. |
| Credits, timelines, announcements | Create/assign/default/withdraw, Free limits, Hebrew estimate and alternative opinions, stale/retry, explicit announcement failure and retry; draft preserved, no disclosure broadening. | Final protected requalification; review action density. |
| Reader + research | Shared reader options and section sizing/Escape, five nav widths; People/Places search eight cells; #611 concordance four widths plus exact Hebrew/Greek IDs, paging, public jump, unavailable-index retry and corpus isolation; map/keyboard/pinch/wheel and single-point double tap/reset, source links and public map/timeline publish/withdraw. | #599 interlinear, #601 native first paint held; final Safari/RTL. |
| Authoring/export/import | Compact editor save/format/draft flow, Find & Replace real SQL/selected apply/Undo/PDF; export actual preview/download, import CSV and Word/USFM/USX pure tests. | #581 recovery/pending/gate, #580 stale preview, #583 import focus, #585 mobile Articles hierarchy held for stack reconciliation. |
| Auth + admin | Homepage and login delayed failure/retry; #617 registration delayed failure/retry/success with exact next path; #613 admin close/reopen spinner, failure recovery, non-admin denial. | #588 in-place legal retry; protected stage/release; signup external delivery is intentionally not tested locally. |
| Public profile/project | Discovery panel positions, visitor/member access, progress next-level disclosure, anonymous privacy fields, source-linked public research. | Public work and rights/attribution flags; final route-specific checks. |

**Release discipline:** #589 and #600 have been verified live. #590 and later branches, including #617, are awaiting their sequential approvals/QA as applicable. The reference and this coverage table are not deployment authorization.

## Exit criteria

A template is complete only when its shared-component usage, visual hierarchy, interaction/navigation flow and regression evidence are recorded. Existing flags/permissions must remain correct. The Wednesday Dec 30 launch is the target, not permission to skip gates.

## Dec 25 follow-through (candidate, not yet released)
- Latest combined candidate #629 (69986396c191a5ec77c45e8c57d5ae66161a4238) has 126/126 shared modules reachable (independent TypeScript import graph); the previous candidate had seven unused modules. The repository regression reports 745 interface files reached and only reader routes request scripture fonts early. Shared registry is generated from code, not manually edited.
- Independent optimized browser comparison #622 vs #629: 36 checks across nine public routes at 390 and 1280. No JS exceptions, overflow or duplicate H1. Ordinary requested font files 156,276 → 37,520 bytes (-76%); Browse 46 → 25 requests and 21 → 6 navigation-prefetch requests at both widths. Hebrew and Greek reader font loads retained. Local requested assets are not production field metrics.
- Claude reported 65 routes plus 27 unavailable/secondary states at 390/1280 and safe-control interactions. Real Safari/physical iPhone, live invitations and nonempty public content need exact staging requalification. #627 lazy editor specifically needs iPhone keyboard/focus validation; #620–622 needs staged backup and reset/restore verification. Independent synthetic 149-table backup restore rehearsal passed with nonempty commentary, translation, Scripture, published icon and pending signup.
- #625 neutral pricing, #595 linked-reader match retry, #630 compact interlinear labels and #631 native canonical Scripture are verified live. Production canonical spot checks returned native files, no notice, and correct chapter verse counts; this is not a field-performance guarantee. The combined #629 UI candidate remains pending release after the stack migration gate. Do not describe the entire site as redesigned or legacy-free on production until verified.
