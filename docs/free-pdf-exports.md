# Free PDF exports at Pro launch (#806)

Off by default. Nothing changes for anyone until the owner approves the Pro launch.

## The rule (owner decision, 2027-01-01)

A Free account can download two finished book PDFs each calendar month. The count resets on the 1st (UTC). Free PDFs are 7 × 10 inches and say "Created with DrashX" once, on the copyright page, or on the title page when there is no copyright page. Nothing is printed across the book itself.

## What counts

- **Counted:** a finished book PDF, or a PDF of a whole section-based work, once it has been built and is ready to send.
- **Not counted:** previews, which carry a pale "Preview" mark; failed, blocked or abandoned builds; Word, EPUB, USFM and USX; and a PDF of one section.
- **The same unchanged book again is free that month,** so retries, double clicks and lost downloads cost nothing. The database keeps a fingerprint of each finished book, never its content, until the end of the following month.
- **Two tabs cannot both take the last export.** Each build holds its own numbered place while it runs and gives back only that one if it fails. It counts in the month it started.
- **Only on purpose.** A whole section-based work is counted only for a request sent from a DrashX page. An ordinary link to it is refused while a limit applies, and a link to one section still works.
- **Pro:** unlimited for a Pro account, and for everyone working in a project whose owner has Pro. They keep every size and have no required credit.
- **Saved settings are never changed.** A project that chose another size gets it back with Pro.
- If the count cannot be read, the export goes ahead. Reading and editing are never affected.

## Turning it on

1. Apply `20270101032900_free_pdf_exports.sql` and release the app. Still off.
2. Turn on the `pg_cron` extension if it is off, run `select cron.schedule('remove-old-pdf-exports','23 3 * * *','select private.remove_old_pdf_exports()');` and check that the job is listed in `cron.job`. The migration does this itself when the extension is already on. Without it old fingerprints are not removed.
3. Review and publish the privacy text below, with the owner's approval.
4. At the approved Pro launch: `update private.pdf_export_controls set enabled = true;`. The limit is the `monthly_limit` column.
5. In the same release, change the pricing page and guides from planned to live wording.

## Draft privacy text (not published)

> **Free PDF exports.** To count the PDF exports included with a Free account, we keep a fingerprint of each finished book for your account. It is a code made from the content, and the book cannot be read from it. We remove it at the end of the following month, or when you delete your account.

To stop, set `enabled` to false. Exports are unlimited again at once.
