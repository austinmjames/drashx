# American Standard Version (1901)

The American Standard Version of the Holy Bible, first published in 1901.
**Public domain.** [eBible.org publishes the source and license notice](https://www.ebible.org/find/details.php?id=eng-asv).
This public domain Bible translation is brought to you courtesy of eBible.org. [Support its free Bible access](https://eBible.org/give.php).

## Pinned source and regeneration

Source: [eBible.org BibleWorks VPL archive, 2026-12-07 edition](https://ebible.org/Scriptures/eng-asv_vpl.zip), archive SHA-256 `7102251c55f754e4799c5803bce501b0877e632508e0ac684822e5800ca1f7be`, text member SHA-256 `8924ef74086d572425b1e335f531c7c529a561969e5c851e456b84c2ce6ad858`. The publisher’s VPL removes formatting, paragraph breaks, notes, introductions and noncanonical headings; it sometimes inlines Scripture superscriptions in the verse text. The distributor's text is imported as plain text, not HTML or SQL.

Versification data: [United Bible Societies Institute for Computer Assisted Publishing English-to-BHS map](https://github.com/ubsicap/versification_json/blob/0833abd5252e810fc76e80919a3109ed9c9cc3ae/examples/eng.vrs), MIT; [license](UBS-MIT-LICENSE.txt). Raw mapping SHA-256 `003981c7f43c69b73b60d40a3f35f72e7ee017a686a6fb206f19a1b721157541`.

```sh
curl --fail --location https://ebible.org/Scriptures/eng-asv_vpl.zip -o eng-asv_vpl.zip
curl --fail --location https://raw.githubusercontent.com/ubsicap/versification_json/0833abd5252e810fc76e80919a3109ed9c9cc3ae/examples/eng.vrs -o eng.vrs
python3 scripts/import-asv.py eng-asv_vpl.zip eng.vrs
python3 scripts/import-asv.py eng-asv_vpl.zip eng.vrs --check
```

An upstream update will intentionally fail the checksum. Review the new source before changing the pin.

## Alignment and coverage

Each file contains only the specified book, keyed by the actual catalog OSIS anchors. `coverage.json` lists the 31,010 mapped verses (out of 31,166 catalog anchors) in all 66 books and all unavailable anchors. The translator's numbering is not assumed to be identical to Hebrew or Greek. The UBS source map accounts for one-to-one shifts such as Genesis 31–32 and Joel 2–4. Known ASV-specific aliases, joins and source-clause splits are explicit in the script. Unresolved combined superscriptions and boundary disagreements are not approximated; blank, omitted, suffix-only, and source-only rows are not treated as replacement scripture. No project translation, base translation, or original Scripture is modified. Missing ASV verse text is unavailable, not substituted with JPS or WEB and not counted as a project edit.
