# #456: Named project translation editions

Local candidate only. Existing projects retain their globally locked public source
choice and one editable row per project/verse; the working version identity is one
new metadata row per project/work with explicit user naming. No backfill or source
modification; existing edited versions appear unnamed until explicitly named.
The first-name setting and existing checked text and note save share a transaction.

- DRASHX_NAMED_TRANSLATIONS_ENABLED=1 plus the separately approved private
  named_translation_controls.enabled gate is necessary before the new UI
  activates. Both default off. Schema can be reviewed without changing any user
  records. Do not activate solely because the migration is installed.
- Authorized readers get only their project's names; naming and rename require
  current legal acceptance and the existing edit_translation permission.
- Stable edition ID and verified work ID are independent of visible name.
  Original WEB/JPS or chosen ASV remains unchanged. Compare (#170) and Find &
  Replace (#158) must consume those stable identities; neither may use the
  displayed name or locale as an edition target.
- Existing Tanakh/NT verse-shaped editor only; other work/section translation
  storage remains unchanged. No cross-work fallback or new corpus imports.
- Local fixture: gate-off legacy save, explicit legacy naming without data
  changes, independent Tanakh/NT creation, role/foreign project rejection,
  forged category/version rejection, duplicate first-name and stale rename
  refusal, note/body rollback, original source identity unchanged, grant review.
- UI QA: 320/390/768/1280, first edit prompt and cancel, first successful save,
  second edit without prompt, isolated name per category, Settings rename,
  concurrent first edit and stale rename, viewer and source read-only.
