# Milestone 2c — public launch

Official public release of the free platform.

Phone layout (#001) and skeleton loaders (#002) still apply. Their acceptance is an invariant in AGENTS.md.

## #009 — Legal pages and acceptance records

`[2c][p2] [Done:2026-12-14] #009 (x1): Legal pages and acceptance records`

## R2f — Legal pages and acceptance

Added Dec 12, 2026 (Austin). Ship with or right after R2d (account and profile), and before inviting people outside the family.

**Scope.** Privacy Policy, Terms of Service, an Acceptable Use and content policy (user commentary is user content), a copyright notice with the text attributions from `data/texts/NOTICE.md`, and a cookie notice if analytics are added. Onboarding has a required acceptance step.

**Acceptance.**

- `/legal/privacy`, `/legal/terms`, `/legal/acceptable-use` and `/legal/attributions` are public and linked in the footer.
- Sign-up cannot finish without ticking "I agree to the Terms and Privacy Policy" (unticked by default). Existing accounts see a one-time acceptance screen.
- Each acceptance records the user, the document, its version and the time. When a document's version changes, users are asked to accept again at next sign-in.
- The terms cover: users own their commentary and grant DrashX a license to host and display it to their collaborators; project owners control access; account deletion and data export; age minimum (13+, or 16+ in the EU); no warranty on translations or lexicon data; DMCA contact.
- The privacy policy covers what is collected (name and email) and how historical sensitive profile data was handled before the open catalog, Supabase and Vercel as processors, no sale of data, and how to delete an account.
- The texts are drafted from standard templates and marked for Austin's review. They are not legal advice, and a lawyer should look before paid tiers launch.

**Schema and architecture.** `legal_documents` (slug, version, published_at, body) and `legal_acceptances` (user_id, slug, version, accepted_at), with RLS so users see only their own acceptances.

## #027 — Launch clips, verse posts, and notes

`[2c][p3] [Planned] #027 (x1): Launch clips, verse posts, and notes`

**Scope.** From the marketing homepage (milestone 2b, #025): Launch content: short clips of the reader and word study, and a verse of the day post (could be automated from the site). Public release notes already ship at `/changelog` from `data/public-releases.ts` (GitHub #146). Do not add a second release-notes page.
