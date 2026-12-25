# New avatars and project icons: migrations, release and going back

For #622, which contains #620 and #621, with migrations `20261225140000_avatar_looks.sql` and `20261225150000_project_icons.sql`. Run by the release owner; connection details stay out of files and chat.

Nothing old is changed or cleared. New avatars go in `public_profile_drafts.avatar_look`, new icons in `public.project_icons`, and the public copy of an icon in `private.project_publications.icon`. The app before this release ignores all three. The new app shows the default until someone makes a new avatar or icon.

1. **Record.** `psql "$DB" -v ON_ERROR_STOP=1 -f supabase/review/launch-reset-check.sql > before.txt`. Read-only: rows and a checksum for every table in `public` and `private`, and the number of accounts.
2. **Back up** as for any migration.
3. **Migrate.** `20261225140000`, then `20261225150000`. Each is one transaction. The live app keeps working in full afterwards, so there is no hurry between this step and step 5.
4. **Compare.** Run step 1 again as `after.txt`, then `diff before.txt after.txt`. Two new empty tables may appear, `private.registration_look_pending` and `public.project_icons`. Any other line must be a table people wrote to in between.
5. **Release** #622. The new app needs both migrations.
6. **Look.** Sign in, save an avatar and a project icon, reload; open a published project page signed out.

**To go back:** redeploy the previous app version. Old avatars, icons and public icons are all where they were, and can be edited. New ones stay stored and return with the next release. There is no database step.

**Who sees a new avatar:** the same people who could see an avatar before: project members who are not blocked, and everyone once the profile is published. Old avatars keep their own privacy settings.

**Later:** removing the old columns, tables and functions is a separate migration, once nobody would go back.

## Rehearsal

December 25, 2026, local PostgreSQL 16, synthetic data: old custom and single-icon avatars, one waiting for email confirmation, old icons with and without the builder's details, and a published project.

- The comparison in step 4 shows the two new tables and nothing else.
- Every database test the live version has passes unchanged after both migrations, apart from the list of functions guests may call, which gains one. New tests cover who can read and change the new values, sign-up, blocking, publishing and hiding.
- In a browser, the new app saved an avatar and an icon beside the old ones, published the project with the new icon, and reset it. The old values did not change.
- The live version (`4c4bf6b4`) was then run on the same database: it showed the old icon and public page and reset the old icon, and the new values did not change.

Not covered: real data, scripture and commentary rows, and the hosted service's own backup tools.
