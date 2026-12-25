# Import my work (#280)

New project → Import my work. Off until the owner turns it on, and hidden from people with nothing to copy.

## Rules

- You can take commentary you wrote, translations you last saved, and articles credited to you.
- Anything the saved history shows someone else also edited is left out and counted. Edits made before the history feature was turned on cannot be detected.
- Other people's replies, members, permissions and public links are never copied. Links into the old project become plain words, and images are dropped.
- The source project never changes. The new project is private.
- When two projects word a verse differently, the higher project in the list wins, and any verse can be switched before creating.
- **Projects you leave:** when a membership ends, your own work is saved for you first, even if the owner also deletes it. You can import or delete that copy. Nothing is saved when a whole project or account is deleted, and work from projects left before this was turned on cannot be recovered.

## Turning it on

1. Apply `supabase/migrations/20261224211000_project_tools.sql`, `20261224214000_member_cleanup.sql`, then `20261224216000_work_import.sql`.
2. Publish the updated Privacy Policy, which covers the saved copy: `supabase/publish/2026-12-24.1-privacy.sql`, only after this app version is live.
3. Apply `supabase/migrations/20261224218000_work_import_pro.sql`. Importing then needs Pro, read from the account’s `drashx_author_pro_until` date, the same check as custom usernames, or the existing complimentary grant for projects the account owns. Free accounts can still see and delete their saved copies.
4. Run `update private.work_import_controls set enabled = true;`.

## Checked

`supabase/tests/work_import.sql`, `scripts/verify-work-import.ts`, and a browser run at 390 and 1280px with made-up projects.
