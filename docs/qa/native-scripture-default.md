# Canonical Scripture: native base first (#436)

The public reader and project reader use the committed Tanakh and New Testament
base for these 66 books. The Tanakh uses JPS 1917 and the New Testament uses
World English Bible. The native base is not an outage fallback: it is the
normal source. Other collections and explicit database-catalog callers still
use the existing bounded online lookup; an unavailable native book also tries
the catalog.

## Why

In a Dec 25, 2026 spot check the live Genesis 1 endpoint took 5.59 seconds and
displayed the online-catalog failure notice; Matthew 1 took 4.28 seconds. Neither
reader needed a remote Sefaria call: the online path was the site's own
Supabase catalog.

A read-only production check compared all 66 canonical books and 31,166 verses.
For each book, the ordered verse ID, original text, canonical English body, and
omission flag were hashed and compared with the corresponding committed JSON.
All 66 matched exactly. Production Tanakh/NT had no database-only alternative
English editions (only JPS 1917 and WEB respectively); bundled choices remain
available. The Quran and other collections are not changed.

The canonical base is committed deliberately so future source changes must
update the versioned corpus and verify its parity against the online catalog
before release. This is not a change to project translations, manuscript data,
permissions, chosen comparison editions, or rights. Recheck parity if the
canonical source configuration changes.

## QA

- All 66 canonical books load from files, with the same translation title and
  no network catalog request or false outage notice.
- Existing bounded database fallback and translation precedence tests continue
  on the explicit database path; noncanonical catalog remains online-first.
- Real local production-build browser test with an unavailable catalog: native
  text is available at mobile and desktop widths, plus catalog failure and
  recovery remain tested on a noncanonical collection.
