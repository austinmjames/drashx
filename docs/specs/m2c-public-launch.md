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

**Scope.** From the marketing homepage (milestone 2b, #025): Launch content: short clips of the reader and word study, a verse of the day post (could be automated from the site). Public release notes and RSS already use the single [public manifest](../../data/public-releases.ts) (GitHub #146/#243); do not create a second release-notes page. **Dec 23 correction:** Daily verse is a signed-in, preference-scoped feature only. Explicit Profile Judaism selects the committed Tanakh subset; Christianity selects the committed Tanakh/New Testament rotation. No selected/supported tradition (including no profile and signed out) hides discovery and contents, with generic noindex metadata and no sitemap entry. No project/legacy/inferred fallback. Share the exact public verse permalink, never the personalized route or religion.

## #455 — Public project announcements and follow/unfollow

- Scope: publish, update and explicitly delete bounded plain-text announcements in Basic details for project Owner/Admin; existing public project URL shows announcements and a private per-account follow/unfollow action. No private follower list, counts, membership grant, external notification, messaging or paid services.
- Acceptance: owner/admin only; anonymous readers see only approved announcement title/body/date on an explicitly public project; signed-in confirmed accounts with current legal acceptance can follow/unfollow idempotently. Hide/transfer suspends updates and follows, preserving history; re-publication of updates and following both require new explicit action. Stale edit revisions fail closed. Compact accessible #332 controls on 320/390/1280px.
- Schema: private `project_community_controls`, `project_announcements`, `project_followers`; independent default-off capability and existing public-project publication gate, no direct API grants. Protected QA/approval before migration activation.

## #417 — Public project profile, support and scope

- Admin-reviewed project details only; hide returns a neutral locked page and no preview image. Public project cards use authentic DX logo, project badge, approved title and About, with readable small-card typography. Owner may add a safe HTTPS support URL; omit it if absent. No payment processing.
- Follow at the top, latest announcement first; desktop side pane and compact mobile history. Explicitly labeled public-page update replaces duplicate checkbox, without automatic publication.
- Optional approved scope and completion: choose entire collections or individual books; a collection suppresses its children. Weighted progress is distinct edited verses divided by distinct available verses in that scope. Scope labels, completion and translation names are independently reviewed; no private names or work content are automatically exposed.

## #461 — Public announcement discussions and continuation

- Signed-in readers use their DrashX account. Public announcements can be liked, commented on, and replied to; contributors are identified with a compact badge, with bounded threading and moderation. Team and follower notifications must remain scoped, deduplicated and privacy-safe.
- Guests can start Follow, Like, Comment or Reply, register or sign in, then return to that exact visible project/post. Follow/Like preserve explicit intent idempotently; comments and replies open the composer, never post unreviewed text. Expire intent, recheck visibility, permissions, block and legal status, and never accept an arbitrary return URL.
- Facebook and X sign-in are a future optional convenience only after provider setup, security/identity linking, privacy and costs are verified/approved. Never display a nonfunctional provider button or allow anonymous spam. #332 compact controls and accessible phone/desktop QA required.

### #464 — Optional Google and Facebook sign-in (provider approval required)

Scope: free basic verified identity via Supabase SSR OAuth, individually gated by server flag and actual provider settings. Apple/X deferred. UX #332: compact labeled options alongside existing email forms. Acceptance: strict callback origin, S256 PKCE bound to one-time nonce and exact verifier flow, generic cancellation/error, verified provider email identity, no silent account switching or publication, preserve legal/account and existing signed-out public interaction return; no auto-post. Email-only opted-in referral attribution remains authoritative; clearly disclose that OAuth does not attach referral credit. Public data deletion instructions use existing privacy contact. No auth schema change. Real developer console/provider verification, protected tests and explicit production activation approval required; see docs/qa/social-auth.md.

## #491 — Public profile recommendations and More actions

- Desktop recommendations pane; stacked below profile on tablet/phone. List only public, searchable, consented people and actually published projects, bounded to four per group; use public names/titles/paths only. Exclude current profile, viewer, followed entities and blocked accounts in both directions. No private graph, membership/religion ranking, or manuscript activity.
- Use existing account follow flows; guest project follows preserve the request through registration. Guest people follow leads to sign-in and the specific profile. Block/Unblock and Report via email live in More. Report opens the support email draft with only the public handle; it never auto-sends or claims receipt. Follow controls remain subject to existing restrictions.
- Schema: private default-off gate plus bounded security-definer RPC with explicit grants to anon/authenticated; no direct table grants. Protected QA and review before activation.
