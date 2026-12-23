# DrashX project import files (v1; #444)

These templates define the CSV import contract. When available, Project Settings → Import preview displays the target project, source file numbering, permitted content type and validation results before any write operation. Remove every example row before submitting your own work.

- `commentary-v1.csv`: one row per note; multiple notes may point to the same verse. Headers are `book_osis,chapter,verse,end_verse,title,commentary,kind,sort_order,source_id`.
- `translation-v1.csv`: one row per verse, currently English (`en`) only. Headers are `book_osis,chapter,verse,translation,language,source_id`.

Save as UTF-8 CSV (comma-separated; a UTF-8 BOM is accepted). Keep every column, preserve the header and order, and leave optional fields blank. A field with a comma, line break, or quotation mark must be surrounded by double quotes; double embedded quotes. Avoid copying from a workbook with formulas or macros: use plain text values, not workbook files. Text is imported as plain text, never executable HTML. Rich formatting and footnotes are not part of this v1 format; unsupported footnote markers are rejected instead of silently dropping linked information.

| Field | Required | Meaning |
| --- | --- | --- |
| `book_osis` | Yes | Exact case-sensitive canonical OSIS book code (e.g. `Gen`, `Matt`, `1Sam`). Only books available in the target project. |
| `chapter`, `verse` | Yes | Positive whole numbers in the numbering scheme explicitly chosen for this file. Hebrew and standard English Bible numbering can differ. The server maps these to real canonical IDs; missing or ambiguous addresses are errors. |
| `end_verse` | No | A later verse in the same source and canonical chapter. Every intermediate verse must map to one contiguous canonical passage (maximum 1,001 verses in a range). Commentary only. |
| `title` | For callouts | Up to 200 characters; may be blank for other note styles. |
| `commentary`, `translation` | Yes | Plain text, up to 20,000 characters; Unicode including Hebrew and Greek is accepted. |
| `kind` | No | `lemma` (default), `note`, or `callout`; callout needs a title. |
| `sort_order` | No | Nonnegative integer to order imported notes within an import; never rearranges existing notes automatically. |
| `language` | No | `en` (default), the current supported project translation language. Future languages need real project support. |
| `source_id` | No, recommended | Stable unique identifier from your own source. 1–128 letters/digits/dots/colons/underscores/hyphens, starting with a letter/digit. Keep the same ID on retries. |

The v1 validator caps a file at 2 MiB and 10,000 data rows. It reports the physical CSV line for invalid or duplicate entries, including multiline quoted records. Validation is read-only; when importing is enabled, review and confirm at most 1,000 ready rows per atomic batch. Existing writing is never overwritten. Duplicate entries and conflicts are skipped. Importing never publishes anything or edits source Scripture.

In the preview, an existing identical note or translation is skipped. A conflicting translation written by another user or containing existing footnotes is protected; the importer cannot replace it. A conflicting translation written by the current user and any previously saved translation row remain unselected; edit existing writing separately. An invalid file is not automatically partially selected. Confirmation revalidates the current project, actor, file digest, row mapping and writing before applying. Undo removes only unchanged imported rows as one batch; a later edit, reply or footnote prevents removal. A locked base edition remains locked.
