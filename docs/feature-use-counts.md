# Counting how often each area is opened (#812)

Off by default. Nothing is counted until the privacy text below has been reviewed and published and the owner says yes.

## What it does

When someone opens a main page, our own server adds one to a total for that UTC day and broad area: Browse front page, Reader, Project editor, Articles, Export, Notifications, Maps, Timeline, Topics/people/places, or Word study. The admin overview shows the totals under "Most opened areas".

- **Stored:** the day, the area and a number. Nothing else has a column.
- **Never sent or stored:** who it was, account, project, page address, book, passage, collection, religion, search words, IP address, browser, or referring site.
- **No browser code, cookie, outside service or new cost per visitor.** The server makes one small database call after the page has been sent.
- **Not counted:** pages prepared in advance, saves, known bots, and anyone who sends Global Privacy Control or Do Not Track or who answered "No thanks" to analytics. That answer is the way to object.
- **Read only to decide whether to count, then dropped:** the privacy signals, the saved analytics answer and the browser name (to spot bots).
- **Reports:** site admins only, complete Monday to Sunday weeks, and "Under 10" instead of small numbers. Days are deleted after 400 days.

## What the numbers are not

They count openings and refreshes, not people or visits. Scrolling on to the next chapter does not count. Pages served ready-made, such as individual Browse pages, guides and the homepage, are not counted. There is no history from before it was switched on. Hosting and database providers keep their own request logs as before; this adds no logging, but the database provider does see one more request from our server.

## Draft privacy text (not published)

> **Totals we count ourselves.** To see which parts of DrashX are useful, our server keeps a daily total of how often broad areas, such as the Reader or Maps, are opened. The totals contain no names, accounts, addresses, passages or searches, and cannot be linked to you. They are deleted after 400 days. We do not count visits when your browser sends Global Privacy Control or Do Not Track, or if you choose "No thanks" for analytics.

## Questions for the reviewer

1. Reading the saved analytics answer happens only to respect a refusal. Does the notice describe that well enough?
2. Is a published notice with an objection enough in every region served, or should counting wait for a yes in some of them? Calling this "essential" would not remove any consent rule.
3. Does publishing this text need a new policy version, which would ask every member to accept again?

## Turning it on, in order

1. Apply `20270101032800_feature_use_counts.sql` and release the app. Still off.
2. Finish the review and publish the privacy text, with the owner's approval.
3. Make a random key of at least 32 characters. Store only its SHA-256 in `private.feature_use_controls.key_sha256` and set `enabled` to true.
4. Set the key as the server-only variable `DRASHX_FEATURE_USE_KEY` for production only, so previews never add to live totals.

To stop, set `enabled` to false. To erase, delete the rows in `private.feature_use_daily`.

## Checks

`scripts/verify-feature-use.ts` (rules), `supabase/tests/feature_use_counts.sql` (access, retention, small numbers), `scripts/verify-feature-use-browser.mjs` (the built app, recording exactly what is sent) and `scripts/verify-admin-overview-browser.mjs` (the admin report).
