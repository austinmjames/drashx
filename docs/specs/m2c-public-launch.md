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

**Scope.** From the marketing homepage (milestone 2b, #025): Launch content: short clips of the reader and word study, a verse of the day post (could be automated from the site), and release notes. **Dec 23 correction:** Daily verse is a signed-in, preference-scoped feature only. Explicit Profile Judaism selects the committed Tanakh subset; Christianity selects the committed Tanakh/New Testament rotation. No selected/supported tradition (including no profile and signed out) hides discovery and contents, with generic noindex metadata and no sitemap entry. No project/legacy/inferred fallback. Share the exact public verse permalink, never the personalized route or religion.

## #455 — Public project announcements and follow/unfollow

- Scope: publish, update and explicitly delete bounded plain-text announcements in Basic details for project Owner/Admin; existing public project URL shows announcements and a private per-account follow/unfollow action. No private follower list, counts, membership grant, external notification, messaging or paid services.
- Acceptance: owner/admin only; anonymous readers see only approved announcement title/body/date on an explicitly public project; signed-in confirmed accounts with current legal acceptance can follow/unfollow idempotently. Hide/transfer suspends updates and follows, preserving history; re-publication of updates and following both require new explicit action. Stale edit revisions fail closed. Compact accessible #332 controls on 320/390/1280px.
- Schema: private `project_community_controls`, `project_announcements`, `project_followers`; independent default-off capability and existing public-project publication gate, no direct API grants. Protected QA/approval before migration activation.
