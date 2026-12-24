# Component library first pass — action buttons

Audited #540 tree against the Dec 23 v2.6 style/component specification incorporated in `docs/STYLE-GUIDE.md`. The implementation keeps Material 3 semantic roles, 4px grid, 14px control labels, familiar Lucide icons, one prominent action per task and a minimum 44px target.

## Before: inventory

Static TSX inventory (not a rendered control count): 291 files, 437 native button tags, 41 `PendingSubmitButton` tags. Existing `accountButtonClass` appeared 92 times, `accountSecondaryButtonClass` 217 times, including imports. An AST pass over 668 native/pending/link action nodes identified 40 Add/New/Create labels and 24 class expressions (some differ only in layout or disabled state). This is an estimate, not a claim that all 40 are independent styles. Dynamic labels/menus may evade the inventory.

| Existing family | Concrete locations | Before |
|---|---|---|
| Primary/secondary account class used outside account forms | project manager, intro Add article/outline, export Add Credit, timelines | 48px min, 20–24px side padding, filled/tonal; visually large for inline work |
| Quiet Add label | commentary note, registration avatar | 44px, inconsistent corner radius and padding; blue text |
| Add icon | chapter Add article, project article manager, timeline creation | all 44px but inconsistent round vs rounded-square chrome, tonal vs quiet |
| Independent map controls | New map, Add candidate, Add point, Add route | 44px, different spacing; some actions lack icon |
| Project follow/announcement | public project header and announcements | follow inherited account button sizing, New announcement used independent class expression |
| Special controls | footnote toolbar, commentary insertion gaps, selection rows | different interaction semantics; cannot replace by an ordinary Add button without preserving toolbar/selection or hover behavior |

## Shared component contract

- `AddAction` for native actions and `AddActionLink` for navigation. Same density, typography, radius and icon sizing. Text labels default to a Lucide Plus glyph; use an appropriate semantic glyph for article/project/avatar rather than arbitrary decorations. Icon-only action still exposes the full accessible label and title. Button defaults to `type=button` (forms opt in to submit). Existing Next link destination and navigation callback remain intact.
- `actionButtonClass` centralizes primary, tonal, quiet and outlined variants. Label actions have 44px min height/width, 16px horizontal rhythm, 16px icon; icon-only target is 44px square, 20px glyph. Quiet is for supplementary inline tasks; tonal is ordinary Add; primary is only the principal action. `accountButtonClass` and `accountSecondaryButtonClass` now point to the common contract rather than separately maintained 48px pills. Full-screen login/registration/confirmation form CTA is the explicit 48px input-aligned exception.
- Use only layout utilities (e.g. `w-fit`, `justify-self-start`) at call sites, not another color/size/padding implementation. Keep consent/permission/pending/disabled/guard logic unchanged. Guarded article navigation uses the same class primitive so the existing unsaved-work guard stays authoritative.

First migration: project manager New project; article-manager and chapter-header Add article; inline commentary Add, template Add outline, intro New note; profile credit creation; export Add Credit; new-project scope Add another/Add all; map New map/Add candidate/Add point/Add route; timeline New timeline/Add event/Add alternative opinion; section Add translation; announcement New announcement/public project Follow; registration avatar Create/Edit. Ordinary primary and secondary labels now share the compact base. Special insertion bubbles, footnote tools and selection controls retain semantic behavior; later audit should verify distinct toolbar/picker roles and use shared base rather than flattening their interactions.

Not covered by this first implementation: navigation shell changes, identity-card menus and social actions with specialized behavior, destructive confirmations, segmented controls and selection tiles, all long-tag/rare labels, whole-site interaction audit. No feature permission, capability gate, project data, or hosted changes. Add variants introduced in future should use these two components/class primitive instead of new literal styles.

## Remaining sampled Add/New/Create controls after the migration

The same static AST pass sees 19 raw Add/New/Create controls (including conditional duplicates) instead of 40, plus the new shared components. The following remaining concrete controls are deliberately accounted for, not claimed migrated to `AddAction`:

| Location / action | Why it remains |
|---|---|
| `components/library-toggle.tsx` · Add to library (guest link and signed-in toggle) | Paired add/remove membership state and server submit; an existing specialized toggle, not independent creation. Keep permission, form and status feedback. |
| `components/manuscript-footnote-controls.tsx` · Add footnote | Compact toolbar with caller-provided reference icon, focus restoration and dialog; same 44px reference toolbar family. |
| `components/project-passage-picker.tsx` · Create project | Navigation menu option; match other menu choices, not a free-standing CTA. |
| `components/workspace-project-context.tsx` · Create project / Create new project | Collapsed project-context badge and project-switcher menu row; navigation team auditing separately. |
| `login/page.tsx` · Create an account | Secondary authentication navigation link, not a prominent Add action. |
| `profile/credits/credit-manager.tsx` · Create credit submit | `PendingSubmitButton`, shared tonal class, dynamic Save/Create and required pending feedback. The separate opener was migrated. |
| `profile/preset-avatar-picker.tsx` · Create avatar / Change | Identity-card compact column also has avatar/pencil trigger; retain specialized preview/edit layout rather than expand the row; registration uses shared Add. Profile identity audit separately. |
| `commentary/.../introductions/intro-article.tsx` · Add note / Post reply submit | Dynamic submit/reply mode, shared tonal class, explicit pending. The separate New note opener was migrated. |
| `commentary/.../studio-shell.tsx` · Create project | Existing primary class and guest panel action; same 44px style with FolderPlus. Chapter Add article uses shared quiet icon class to preserve guard. |
| `projects/[slug]/direct-invite-form.tsx` · Create link | Shared tonal form submit, not an inline Add; preserve server form/pending. |
| `projects/[slug]/link-share/[kind]/[sourceId]/page.tsx` · Create share link / Request owner approval | Shared primary final share/consent action. |
| `projects/[slug]/page.tsx` · Create link | Shared tonal invite form submit. Project header changes being handled separately. |
| `projects/[slug]/single-use-invite-form.tsx` · Create single-use link | Shared tonal form submit preserving pending/revoke token semantics. |
| `projects/[slug]/timelines/timeline-editor.tsx` · Create timeline | Shared primary final submit, form Enter support. New timeline icon and Add event/opinion openers migrated. |
| `projects/new/page.tsx` and `projects/new/project-book-choices.tsx` · Create project | Shared primary final create submit; layout width responsive, not a new style. Scope add controls migrated. |
| `settings/referral-card.tsx` · Create referral link / Creating… | Shared tonal async action, dynamic pending copy. |

Also explicitly preserve the compact hover/keyboard commentary insertion bubbles (`data-commentary-insert`), export/article add-to-selection rows and scope selection tiles; they are selection/placement interactions, not standalone create CTAs. All newly audited standalone Add openers use `AddAction` or `AddActionLink` unless the specialized control/guard above applies. The remaining menu/identity cases do not establish another general Add button pattern.
