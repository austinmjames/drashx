# Individual work sharing (#72, #141 projection prerequisite)

The link-only and indexable publication switches remain **off**. Applying these migrations creates no public works; neither project visibility nor existing private articles are changed. A historical article without a recorded creator cannot be shared by guessing authorship. Newly created articles record the authenticated creator in the database; no client-selected author.

## Protected staging sign-off

- Test using synthetic projects, confirmed author and different owner, plus unrelated collaborator and anonymous browser. No production content or account names.
- Create a link from an exact commentary/action or article. Review the complete text, footnotes and optional public tags; author must consent and current owner must approve the same immutable revision. Keep private profile, sibling notes, threads, project slug and membership out of the payload.
- Anonymous commentary view shows just the public canonical cited verse and that note; article view contains only the article. Check actual DX mark and type-specific 1200 × 630 preview at 320px and smaller. Test title fallback and Hebrew/Greek text. Share text contains the approved excerpt, verse reference when applicable, #drashx and explicitly approved tags. Do not actually post to a social platform.
- Verify 320/390/768/1280px, touch, keyboard, public and owner controls, refresh and denied access. Exercise stale revision, transfer, removed/deleted author/source, suspended author and owner, gate pause, and withdrawal. Verify old URLs and cached preview endpoints no longer return the copy from DrashX. External social caches may retain previously fetched material; the consent UI explains this.
- Link-only IDs must remain absent from sitemaps, indexed work and public project listings; allow social crawlers to fetch the link metadata while returning noindex/no-store/no-referrer. Indexed publication is a separate explicit workflow and gate, never required for individual sharing. Ensure authors can withdraw their copies in their Profile after leaving.
- Any production activation requires separate protected privacy/consent review and migration approval, with switches default-off until evidence is recorded.

Local evidence: all migration scripts run on disposable PGlite, public-projection/consent/revision/withdrawal suite and link-only isolation suite, full standalone regression, actual 1200 × 630 PNG output and 320px previews, Chromium public-page, approved-link creation and withdrawal across four sizes.
