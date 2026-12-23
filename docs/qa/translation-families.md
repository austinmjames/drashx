# #462 Logical project translation families

- Existing named editions remain independent unless explicitly reused, grouped or separated.
  No data backfill, same-name inference, deletion or scripture modification. Family IDs and
  collection edition IDs are distinct; the existing immutable original provenance and
  collection-local Find & Replace / comparison continue to use the work/edition ID.
- `DRASHX_TRANSLATION_FAMILIES_ENABLED=1` plus
  `private.project_translation_family_controls.enabled=true` (default off) and the existing
  named-editions gate are required. No rollout or activation is implicit in schema install.
- First saved edit chooses a new name or a specific existing translation. The checked verse
  save and explicit selected relationship are atomic; cancellation is non-mutating. Existing
  independent editions can be linked in Project Settings; shared name rename changes display
  metadata only, and a collection can be separated from a shared name without losing work.
  Stable family and member/edition revision checks reject stale attempts; existing old clients
  cannot silently rename one member away from its shared name. Role/legal/project checks are
  enforced in SQL even if actions are invoked directly.
- Current native verse edit categories are Tanakh/NT. No other corpus/edit capability is
  enabled by this metadata feature. It will support future category-aware editing without
  pretending Talmud or other collections are already editable.
- A scoped public naming projection is separate: explicit opt-in for each permitted
  collection, stable collection ID, no private manuscript or automatic exposure. Public
  scope integration belongs to the independently approved project publication slice.
- Local disposable DB checks cover default-off, no auto-merge even equal names, new family,
  first edit reuse, same family with distinct collection IDs and original labels, wrong project,
  stale anchor and family revisions, explicit legacy link, rename, separate/regroup, no text
  mutations, viewer read-only and grants. Browser fixture tests both collections and Settings
  in 320/390/768/1280 viewport sizes with synthetic data.
