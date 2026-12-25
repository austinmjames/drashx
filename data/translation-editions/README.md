# Translation editions

Public-domain Bibles offered in the reader's **Translation edition** list. They are read-only and never become a project's base text, except `asv` where a project chooses it (see `asv/README.md`).

| Folder | Edition | Source | Status at source |
| --- | --- | --- | --- |
| `van-dyck` | Arabic, Van Dyck | [eBible.org arb-vd](https://ebible.org/find/show.php?id=arb-vd) | Public domain |
| `luther-1912` | German, Lutherbibel 1912 | [eBible.org deu1912](https://ebible.org/find/show.php?id=deu1912) | Public domain |
| `reina-valera-1909` | Spanish, Reina-Valera 1909 | [eBible.org spaRV1909](https://ebible.org/find/show.php?id=spaRV1909) | Public domain |
| `segond-1910` | French, Louis Segond 1910 | [eBible.org fraLSG](https://ebible.org/find/show.php?id=fraLSG) | Public domain |

Downloaded 24 December 2026. `scripts/import-ebible-editions.py` builds the files. Each `coverage.json` names the download, its checksum, and what was left out. Headings, notes and cross-references are removed; no wording is changed.

Verses are placed by DrashX numbering. Where a place is not certain, the verse is left out and the reader shows its default text. Van Dyck has no word numbers, so its places rest on verse counts and the numbering table alone.

The King James Version is not included: printing it in the United Kingdom needs permission.
