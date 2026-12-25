# Avatar and project icon reset: backup, restore test and release

For #620, #621 and #622 with migrations `20261225140000` and `20261225150000`. The owner approved the reset and the joint release. Run by the release owner; connection details stay out of files and chat. The order matters.

1. **Pause.** Finish #595 through #619 first. Pick a quiet minute: between step 5 and step 6 a new avatar or icon cannot be saved.
2. **Record.** `psql "$DB" -v ON_ERROR_STOP=1 -f supabase/review/launch-reset-check.sql > before.txt`. Read-only: rows and a checksum for every table in `public` and `private`, and the number of accounts.
3. **Back up.** `pg_dump -Fc --no-owner -n public -n private -n auth -f drashx-before-reset.dump "$DB"`. Keep it private: it holds people's writing and accounts. Also note the hosted service's own restore point.
4. **Test the backup.** Restore it into a separate, empty project or local database that has the same roles and extensions, run step 2 there, and compare: `diff before.txt restored.txt` must print nothing, provided nobody wrote between steps 2 and 3. If it differs, stop.
5. **Migrate.** `20261225140000`, then `20261225150000`. Each is one transaction: an error leaves that file's changes undone. Run step 2 again as `after.txt`.
6. **Release** #620, #621 and #622 together, right away.
7. **Compare** `diff before.txt after.txt`. Only these lines may differ, apart from tables people wrote to in between:

   | Table | Expected |
   | --- | --- |
   | `private.custom_avatar_expanded_controls`, `_redesign_controls`, `_slots_controls`, `_studio_controls` | gone |
   | `private.project_icon_builder_controls` | gone |
   | `private.registration_avatar_pending` | 0 rows |
   | `public.project_badges` | 0 rows, until someone saves a new icon |

8. **Look.** Sign in, save an avatar and a project icon, reload; open a published project page signed out.

**To undo:** redeploy the previous app version. It reads the empty avatars and icons as its own defaults, but it needs the backup's tables and checks before anyone can save one, so restore those only if the old makers must come back. Commentary, translations, projects, articles, messages and accounts are not touched by either file.

## Rehearsal

December 25, 2026, local PostgreSQL 16, every migration up to `20261225130000`, the local test accounts and projects with 3 saved avatars and 3 icons. The restored copy matched the original on all 149 lines. After both migrations only the tables above differed. Not covered: scripture and commentary rows (none in this database), a published project page, and the hosted service's own backup tools.
