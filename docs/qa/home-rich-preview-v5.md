# Homepage rich preview v5 (#697, #332)

Narrow copy update only. The visible home page redesign remains tracked separately (#341); no layout, nav, renderer, font, identity privacy or reader preview changes.

- Home card keeps the real DX mark, neutral artwork and heading “Turn biblical notes into publishable books”; supporting line now reads “Research. Collaborate. Create.”
- Homepage OG/Twitter title: “DrashX | Research Scripture, Collaborate & Write Books”; description: “Study Scripture, collaborate on translations and commentary, and turn your writing into a print-ready book.” Same wording in both metadata formats and accurate alt text, no direct publishing promise.
- New 1200 × 630 PNG `/share/home-v5.png` (59,405 B), generated with the existing renderer and local fonts. Prior v4 PNG remains available. Public profile and project card URLs remain `?v=4`; their approved identity imagery and privacy checks are unchanged. Restricted/missing cards use the new generic, non-identifying homepage artwork and retain the existing no-store/noindex/404 behavior.
- Local regression: `node --import tsx scripts/verify-public-seo.ts`, `node --import tsx scripts/verify-rich-identity-share.ts`, `node --import tsx scripts/verify-rich-identity-card-render.mts`, then `npm run build` and `DRASHX_CARD_EVIDENCE_DIR=/tmp/home697-evidence node --import tsx scripts/verify-rich-identity-share-browser.mjs`. Tests cover six UAs with actual crawler-visible HTML, 320/400 browser images, legacy v4 file and reader card retention, distinct public identity cards, signed owner/guest parity and revocation. Exact protected preview and production smoke remain required; social platforms may independently retain old previews.

The two updated [320/400px browser captures](home-rich-preview-v5/) use synthetic sample identities; all four individual public project/profile native PNGs are byte-identical to #689’s earlier committed examples.
