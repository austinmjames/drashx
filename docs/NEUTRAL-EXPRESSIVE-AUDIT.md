# Component-first audit · exact staged #589 route inventory

Owner direction Dec 24, 23:31–23:32 CT; canonical [#332](https://github.com/austinmjames/drashx/issues/332). Current-main 36e3003 plus known `app/**/page.tsx` additions in #589 5efce52b. 77 route templates to cover; this is an inventory, not a visual pass certificate. Reconcile later PRs and dynamic route states before release. See [visual reference](../design/neutral-expressive-reference.html).

## Shared-first gate

- [ ] Confirm reusable components: Button/AddAction, neutral pill/badge, field/select, switch, segmented control/tabs, status notice/toast, menu/dialog/sheet, skeleton/pending, semantic icons, PageHeader, navigation, ExpandCollapse (edge/pane), empty state, copy/share and pagination. Fix the shared primitive before adopting it on pages. Never create a competing local style.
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

## Exit criteria

A template is complete only when its shared-component usage, visual hierarchy, interaction/navigation flow and regression evidence are recorded. Existing flags/permissions must remain correct. The Wednesday Dec 30 launch is the target, not permission to skip gates.
