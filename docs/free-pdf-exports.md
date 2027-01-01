# Free PDF exports at Pro launch (#806)

Off by default. Nothing changes for anyone until the owner approves the Pro launch.

## The rule (owner decision, 2027-01-01)

A Free account can download two finished book PDFs each calendar month. The count resets on the 1st (UTC). Free PDFs are 7 × 10 inches and say "Created with DrashX" once, on the copyright page, or on the title page when there is no copyright page. Nothing is printed across the book itself.

## What counts

- **Counted:** a finished book PDF, or a PDF of a whole section-based work, once it has been built and is ready to send.
- **Not counted:** previews, which carry a pale "Preview" mark; failed, blocked or abandoned builds; Word, EPUB, USFM and USX; and a PDF of one section.
- **The same unchanged book again is free that month,** so retries, double clicks and lost downloads cost nothing. The database keeps a fingerprint of each file, never its content, for about two months.
- **Two tabs cannot both take the last export.** A build holds a place while it runs and gives it back if it fails.
- **Pro:** unlimited for a Pro account, and for everyone working in a project whose owner has Pro. They keep every size and have no required credit.
- **Saved settings are never changed.** A project that chose another size gets it back with Pro.
- If the count cannot be read, the export goes ahead. Reading and editing are never affected.

## Turning it on

1. Apply `20270101032900_free_pdf_exports.sql` and release the app. Still off.
2. At the approved Pro launch: `update private.pdf_export_controls set enabled = true;`. The limit is the `monthly_limit` column.
3. In the same release, change the pricing page and guides from planned to live wording.

To stop, set `enabled` to false. Exports are unlimited again at once.
