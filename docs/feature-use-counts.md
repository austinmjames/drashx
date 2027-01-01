# Counting how often each area is opened (#812)

Off by default. Nothing is counted until the privacy text below has been reviewed and published and the owner says yes.

## What it does

When someone who allowed analytics opens a main page, our own server adds one to a total for that UTC day and broad area: Browse front page, Reader, Project editor, Articles, Export, Notifications, Maps, Timeline, Topics/people/places, or Word study. The admin overview shows the totals under "Most opened areas".

- **Stored:** the day, the area and a number. Nothing else has a column.
- **Never sent or stored:** who it was, account, project, page address, book, passage, collection, religion, search words, IP address, browser, or referring site.
- **No browser code, new cookie or outside service.** After the page has been sent, the server makes one small database call for each counted opening. That call uses the hosting and database allowance.
- **Not counted:** pages prepared in advance, saves, known bots, and anyone who sends Global Privacy Control or Do Not Track or who has not said yes to analytics under the current notice. No answer, "No thanks", an expired answer and an answer to an older notice all mean no.
- **Read only to decide whether to count, then dropped:** the privacy signals, the saved analytics answer and the browser name (to spot bots).
- **Reports:** site admins only, complete Monday to Sunday weeks, and a week with fewer than 10 openings of an area is left out of every sum, so small numbers cannot be worked out by comparing reports. Our own accounts are included.
- **Kept 400 days:** a daily database job deletes older days, also when counting is off. It needs the `pg_cron` extension (see below).

## What the numbers are not

They count openings and refreshes, not people or visits. Scrolling on to the next chapter does not count. A work read by section counts like one read by chapter, but its lists of sections do not. Pages served ready-made, such as individual Browse pages, guides and the homepage, are not counted. There is no history from before it was switched on. Hosting and database providers keep their own request logs as before; this adds no logging, but the database provider does see one more request from our server.

## Draft privacy text (not published)

> **Totals we count ourselves.** To see which parts of DrashX are useful, our server keeps a daily total of how often broad areas, such as the Reader or Maps, are opened. The totals contain no names, accounts, addresses, passages or searches. We count only if you allow analytics, and not when your browser sends Global Privacy Control or Do Not Track. Daily totals are deleted after 400 days.

## Questions for the reviewer

1. Counting waits for a yes everywhere. This is not a legal finding. Could some regions allow counting with a clear notice and an easy way to object instead? Until someone qualified says so, unknown means no.
2. Does the analytics question people answer cover this count, or does its wording need to name it?
3. Does publishing this text need a new policy version, which would ask every member to accept again?

## Turning it on, in order

1. Apply `20270101033400_feature_use_counts.sql` and release the app. Still off.
2. Turn on the `pg_cron` extension if it is off, run `select cron.schedule('remove-old-feature-use','17 3 * * *','select private.remove_old_feature_use()');` and check that the job is listed in `cron.job`. The migration does this itself when the extension is already on. Do not go on without it: the text promises deletion.
3. Finish the review and publish the privacy text, with the owner's approval.
4. Make a random key of at least 32 characters. Store only its SHA-256 in `private.feature_use_controls.key_sha256` and set `enabled` to true.
5. Set the key as the server-only variable `DRASHX_FEATURE_USE_KEY` for production only. Any other deployment counts nothing even if it has the key.

To stop, set `enabled` to false. To erase, delete the rows in `private.feature_use_daily`.

## Checks

`scripts/verify-feature-use.ts` (rules), `supabase/tests/feature_use_counts.sql` (access, retention, small numbers), `scripts/verify-feature-use-browser.mjs` (the built app, recording exactly what is sent) and `scripts/verify-admin-overview-browser.mjs` (the admin report).
