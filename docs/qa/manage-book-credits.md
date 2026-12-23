# #380 Manage credits hotfix — release gate

Current main base: `799dd6c800d15ec4e6424e3d98e5073b1266ae97` (#458). Independent of the avatar/named-edition/find-replace candidates.

## Behavior

- Profile has one Manage credits link. Separate private route presents saved name/role cards, one Free/multiple Pro; each card is an explicit approval for future books where chosen, not permission to publish a profile or an access role.
- Make default affects only future project creation/join. Applying a saved card to all current projects is separate and requires typed APPLY TO ALL, explicit consent and exact current membership count; project revision, own-card ownership, confirmed account, legal acceptance and trusted author entitlement checked in one SQL transaction. Former projects are not reassigned.
- First managed action freezes existing current project credit names/roles as previously consented; previous linked/manual export choices and downloaded books stay unchanged. Old approved global name/username is copied into a private saved card only; migration does not edit existing project assignments. Explicit Uncredited is omitted from automatic export candidates; a stale preview with that linked credit fails current-catalog validation. Downgrade keeps stored cards/snapshots and allows withdrawal, no new Pro assignments.
- Modern invitation flow preselects the approved future default when present, offers saved choices available to that plan and explicit skip, and validates the exact card/name/revision with acceptance; existing legacy invite paths still work and stale old choice forms fail safely for managed users.
- Editing a card changes its saved value and future defaults, not previously assigned snapshots until the user explicitly chooses/apply-all. Existing owner-edited export roles/manual credits are respected.

## Protected staging activation

Apply `20261223161500_manage_book_credits.sql` to isolated staging first (default off). Its private controls require all existing publication_credit_controls, project_credit_choice_controls and publication_credit_preferences_controls to be enabled. After authorization, set **only** `private.book_credit_manager_controls.enabled=true where singleton` in staging and test actual confirmed/accepted Free, Pro, former, downgrade, legacy old-schema and withdrawal, including new projects and invitations and actual PDF. Do not enable production before separately approved release checks. Rollback deactivation leaves approved assignment snapshots effective and allows withdrawal; new granting and creation pause. Do not drop tables or overwrite existing choices.

Local evidence: optimized Next build, 320 light/390 dark/768 light/1280 dark Playwright actual PGlite UI; exact DB authorization and security-definer grant allowlist test, real PDF saved name/role and deliberate credit omission, stale preview rejection; focused unit checks. No hosted changes.
