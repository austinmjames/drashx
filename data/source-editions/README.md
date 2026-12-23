# Alternate source editions · reviewed bundle only

The registry is intentionally empty until an exact source edition has been separately reviewed for lawful worldwide public display, redistribution and any required attribution. Do not treat access to a web page, a title's age, or a downloaded file as proof of rights. Do not put credentials, personal files, project text or unverified corpora here. `public-domain` and `cc-by-4.0` are the only currently accepted rights classes; evidence must establish that the specific version/digitization and intended use qualify. Other terms require a separate capability/rights review. A source can be read-only in DrashX even where a license permits more; links to the source and license remain visible.

When approved, add the following metadata to `manifest.json` (example structure only, not a real edition):

```json
{
  "schemaVersion": 1,
  "editions": [
    {
      "slug": "reviewed-edition-id",
      "title": "Exact reviewed edition title",
      "version": "Exact release or publication date",
      "language": "hbo",
      "direction": "rtl",
      "license": "cc-by-4.0",
      "rights": "public-display-reviewed",
      "territory": "worldwide-reviewed",
      "alignment": "canonical-osis-reviewed",
      "sourceUrl": "https://example.invalid/source",
      "licenseUrl": "https://example.invalid/license",
      "evidenceUrl": "https://example.invalid/review-evidence",
      "attribution": "Exact required attribution wording",
      "reviewedAt": "2026-12-22",
      "books": [{"slug": "genesis", "sha256": "<actual 64-character SHA-256>"}]
    }
  ]
}
```

Each book is a UTF-8 JSON array in `<edition-slug>/<book-slug>.json`, e.g. `[{"osisId":"Gen.1.1","text":"<exact verified source text>"}]`. Resolve any differing verse numbering through an independently verified canonical OSIS alignment before packaging. No guessed, duplicated, cross-book, or unknown addresses; preserve the exact source Unicode. Partial coverage is valid and explicitly labeled in the reader. Record the actual file SHA-256 (`sha256sum <file>`); malformed, missing or altered files are not offered. Unlisted editions are never loaded. Validate the complete registry and book data, check the rights and attributions, and run phone/desktop protected QA before adding the actual release bundle. Do not put an unreviewed candidate in the runtime registry just to test it; use the isolated synthetic fixture instead.
