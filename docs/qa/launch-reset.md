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
   | `private.look_before_reset` | new: the copies and old definitions |
   | `private.registration_avatar_pending` | 0 rows |
   | `public.project_badges` | 0 rows, until someone saves a new icon |

8. **Look.** Sign in, save an avatar and a project icon, reload; open a published project page signed out.

**To undo:** run `supabase/review/launch-reset-undo.sql`, then redeploy the previous app version. The first migration keeps every old avatar, icon and published icon, and the old functions and checks, in `private.look_before_reset`; the script puts them back in one transaction. Avatars and icons made in the new makers since then are dropped. No restore is needed for this, so the backup is only for something unexpected. Commentary, translations, projects, articles, messages and accounts are not touched by either file or by the undo.

The old makers' functions, switches and columns stay in the database, unused, until a later migration removes them together with the copies. Do not run that one until the new makers have been live long enough that nobody would go back.

## Rehearsal

December 25, 2026, local PostgreSQL 16, every migration up to `20261225130000`, the local test accounts and projects with 3 saved avatars and 3 icons. The restored copy matched the original on all 149 lines. After both migrations only the tables above differed. Not covered: scripture and commentary rows (none in this database), a published project page, and the hosted service's own backup tools.

The undo, same day: `bash supabase/review/rehearse-launch-reset.sh` applies the first migration alone, then both, saves new avatars and icons each time, runs the undo, and compares. The whole schema and all 274 rows match the start both times, except a profile's last-edited time. It covers old custom and single-icon avatars, an avatar waiting for email confirmation, old icons with and without the builder's details, and one published project's icon.
