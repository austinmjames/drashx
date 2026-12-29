# Milestone 2b — marketing and seo

Technical SEO, indexable public pages, footer links, and pre-launch growth.

Phone layout (#001) and skeleton loaders (#002) still apply. Their acceptance is an invariant in AGENTS.md.

## #010 — SEO, analytics, previews, and monitoring

`[2b][p2] [Planned] #010 (x1): SEO, analytics, previews, and monitoring`

The Core Web Vitals bullet in this section is milestone 4, #011. The rest of this release stays here.

## R2g — SEO, analytics and monitoring

Added Dec 12, 2026 (Austin). Ship early. It's cheap, and every public chapter page (about 1,189 of them) can start ranking now. Ship it alongside R2f, which supplies the cookie and privacy wording.

**Scope.** Google Search Console, Google Analytics 4, Vercel Web Analytics and Speed Insights, error monitoring, and the on-page SEO the reader needs.

**Acceptance.**

- **Search Console:** www.drashx.com is verified as a Domain property (DNS TXT) or URL-prefix property (meta tag in the root layout). `sitemap.xml` is submitted. Production is www.drashx.com for now. Switching the canonical host to the apex (drashx.com) is deferred.
- **Sitemap and robots:** `/sitemap.xml` indexes three public XML files for ordinary pages, Tanakh chapters, and New Testament chapters, each capped at 1,000 URLs. Keep `lastmod` dates tied to significant content changes; use the published document timestamp for legal text. Include public guides, pricing, legal documents, and the section directory. Additional section, profile, commentary, and changelog URLs need a verified public canonical route and a trustworthy update date before inclusion. Robots rules for auth, project and invite routes are separate.
- **Metadata:** each chapter page has a unique title and description (for example "Genesis 1 — Hebrew & English (JPS 1917) | DrashX") that use the first verse, a canonical URL, hreflang only if translations are ever localized, and Open Graph and Twitter cards with a generated OG image (`next/og`) showing the book, chapter and an opening verse.
- **Pretty URLs:** readable, stable, shareable links: `/genesis/1`, `/genesis/1/1` or `/genesis/1#1` for a verse, `/genesis/1/1-5` for a range, `/matthew/5`; alias paths (`/bereishit/1`, `/gen/1`, `/mt/5`) redirect with a 301 to the canonical one; book browser paths like `/tanakh/torah/genesis`; projects at `/p/[project-slug]` with readable slugs instead of UUIDs; old `/read/...` links keep working through redirects.
- **Rich link previews:** every shareable URL (chapter, verse, verse range, published commentary, project invite and the home page) unfurls in iMessage, WhatsApp, X, Facebook, Slack, Discord and LinkedIn with a branded, marketing-quality card. That means a generated OG image (DrashX logo, the verse in Hebrew or Greek and English, book and chapter) and a title and description written to invite clicks. Invite links show "Austin invited you to collaborate on [Project]" without leaking private content. Check it with each platform's preview debugger.
- **Structured data:** JSON-LD `WebSite` with `SearchAction` (so Google can show a site search box), `BreadcrumbList` (Tanakh > Torah > Genesis > 1), and `Book`/`Chapter` where it fits.
- **Rendering:** the first chapter and its text are server-rendered HTML, not client-only, so crawlers see the scripture. Infinite scroll updates the URL (`history.replaceState`) to the chapter in view, and each chapter keeps a real crawlable link to the next and previous one.
- **Speed:** Core Web Vitals pass on mobile (LCP < 2.5s, CLS < 0.1, INP < 200ms). Fonts are subset and preloaded.
- **Analytics:** GA4 is set up with events for sign_up, login, project_created, invite_sent, commentary_saved, word_study_opened, search_used, export_started and subscription_started (L3). Vercel Web Analytics and Speed Insights are turned on. A cookie consent banner gates GA4 (consent mode v2), and the privacy policy (R2f) names Google Analytics.
- **Errors:** Sentry (free tier) or Vercel's log drains for client and server errors, with source maps uploaded and no user content in the error payloads.
- **Later:** Bing Webmaster Tools (it imports from Search Console), a Search Console and GA review routine (monthly: top queries, pages losing clicks, crawl errors), and public share pages for commentary that owners choose to publish (long-tail SEO, ties to L0).

**Schema and architecture.** No database changes. Environment variables `NEXT_PUBLIC_GA_MEASUREMENT_ID`, `GOOGLE_SITE_VERIFICATION` and `SENTRY_DSN` go in Vercel. Search Console and Analytics are also connected to Austin's Google account in Grok Bot, so property creation, sitemap submission and reporting can be done from there.

## #012 — Logo, favicon, and brand basics

`[2b][p2] [Done] #012 (x1): Logo, favicon, and brand basics`

## R2h — Logo, favicon and brand basics

Added Dec 12, 2026 (Austin). Early, because the social profiles, link preview cards (R2g) and marketing page (L0) all need it.

**Shipped.** The existing monochrome DX header mark, favicon, and touch icon now have matching 192px and 512px app icons, a web app manifest, and [brand usage notes](../BRAND.md). Homepage redesign and offline reading are separate.

**Scope.** A standalone DrashX DX monogram (no wordmark in product surfaces), a favicon and app icon set, and a small brand sheet.

**Acceptance.**

- The logo comes in full color, one-color, and reversed versions for dark mode, as SVG plus PNG exports. The mark stays legible at 16 px.
- Favicons: `favicon.ico` (16/32/48), `icon.svg`, `apple-touch-icon.png` (180), Android/PWA icons (192/512, maskable) and `site.webmanifest`, using the Next.js `app/icon` conventions. They're checked on light and dark browser tabs.
- The site header, OG card template and emails use the logo. Austin picks the final logo from 3–4 concepts.
- The brand sheet covers the colors (light and dark), the type (Gentium Plus or Noto Serif Hebrew for scripture, plus a UI font), logo clear space and minimum size. It lives in `docs/BRAND.md`.
- Social kit: profile images and banners sized for X, Instagram, Facebook, YouTube, LinkedIn, TikTok and Bluesky.

**Schema and architecture.** No database changes. Assets go in `public/brand/` and `app/` icon files.

## #015 — Share commentary to social platforms

`[2b][p3] [Planned] #015 (x1): Share commentary to social platforms`

## R3b — Share a commentary to social media

After R3. Every commentary gets a share icon so authors can market their work and the site in one tap.

- **Share text:** "**Genesis 1:1** | {commentary excerpt}. {Project title} | DrashX", plus a link back. The reference is bold where the platform supports it (Unicode bold for X, Threads and Bluesky, which have no markup) and plain elsewhere. The excerpt is trimmed on a word boundary to fit each platform's limit (X is 280 characters with the link counted as 23), and footnote markers and formatting are stripped.
- **Targets:** the native share sheet on phones (Web Share API), and on desktop a menu with X, Facebook, Threads, Bluesky, LinkedIn, WhatsApp, Reddit, email, Copy text and Copy link. Instagram and TikTok have no web share links, so they get **Download image**: a square and a 9:16 story card with the logo, the verse (original and English), the excerpt and the project title.
- **The link** opens a public share page for that one commentary (`/p/[project-slug]/genesis/1/1#c-[id]`) with a rich preview card (see R2g) showing the verse, the excerpt and the DrashX logo. It shows only the shared note and the verse, with a "Read more on DrashX" sign-up prompt, not the rest of the private project.
- **Permissions:** shown to project members with View or Edit access. Sharing a note from a private project asks once per project: "This makes this note publicly viewable at its link." The owner can turn off sharing for the project or revoke one shared link.
- **Tracking:** links carry UTM tags (`utm_source=x`, etc.) and a GA4 `share` event records the platform, so the marketing value is measurable (R2g).
- Phone layout and skeleton loaders as usual.

**Schema and architecture.** Add `shared_commentaries` (commentary id, public slug, created_by, created_at, revoked_at) with RLS: members can create rows for their projects, and anyone can read non-revoked rows through a SECURITY DEFINER function that returns only the shared note, verse and project title. Add a `projects.allow_sharing` boolean, default true. OG and story images come from `next/og` (`ImageResponse`). Depends on R3, R2g (pretty URLs and OG cards) and R2h (logo).

## #025 — Marketing homepage with product captures

`[2b][p2] [In Progress] #025 (x1): Marketing homepage with product captures`
**Status.** Real desktop reader and phone commentary screenshots now use fictional sample notes. Additional feature captures and video are separate follow-ups.

## #026 — Reserve handles and footer social links

`[2b][p2] [Planned] #026 (x2): Reserve handles and footer social links`

Merged (x2) with: Add social links for Twitter/X (@MyDrashX) and Discord (https://discord.gg/336rnYwdDz) to the global site footer.

### L0 — Marketing homepage and paid tiers

Added Dec 12, 2026 (Austin). After core functionality is in (R1–R6).

**Scope.** Rebuild the welcome page as a marketing page: real screenshots and short GIFs or looping videos of the reader, word study, commentary, collaboration and the KDP export, plus clear calls to sign up. Add a pricing page once the tiers below are decided. This feeds L3 (billing).

**Acceptance.**

- The hero shows the product in use (stacked reader with commentary), not stock art. There are at least four feature sections, each with a screenshot or GIF captured from the live app.
- The page loads fast on phones, so GIFs become compressed video with poster images.
- Social and brand presence: reserve the DrashX handle now (before launch) on X, Instagram, Facebook, Threads, YouTube, TikTok and LinkedIn, plus Bluesky. Consistent logo, banner and bio linking to drashx.com. The site footer links to them, and the JSON-LD `Organization` uses `sameAs`. Launch content: short clips of the reader and word study, a verse of the day post (could be automated from the site), and release notes. Austin creates the accounts himself, since they need his phone and email verification. DrashX Buddy drafts the bios, banners and posts.
- The pricing page lists Free and paid tiers with what each includes, matching what L3 enforces.

**Paid tiers.** Decided Dec 12, 2026 (Austin): Free includes only 1 collaborator, to push people toward subscribing. Exact prices are not set yet.

- Free: reading every loaded text, word study and search, 1 project with 1 collaborator, commentary, comments, and PDF export with a watermark or limited pages.
- Pro (per project, monthly or yearly): unlimited collaborators, full KDP hardcover export (print-ready interior and cover template), clean PDF export, translation editing, intros, version history, and priority support.
- Possible add-ons: a one-time "print this book" export purchase instead of a subscription; a team or congregation plan covering many projects.


## #243 — Public release RSS

GrokBot can propose one concise entry in `data/public-releases.ts` through the normal reviewed release workflow. Use only verified production changes and public copy; never copy the engineering changelog or private ticket details. Use an unused stable, URL-safe version ID, ISO date (`YYYY-MM-DD`), display date, plain-text title and summary, and short highlights. Add the newest entry first. The public changelog and RSS are rendered from this file; neither a draft nor a branch publishes a release. Check the feed entry and its changelog anchor on the verified build. Do not enable any separate social posting.


## #813 — Contextual project milestones

On a stable project details page only, offer eligible project owners collaboration/publication review after seven days and three retained commentary entries, articles or edited verses. A 30-commentary-entry threshold triggers optional support guidance, regardless of coverage or readiness; where public and support is available but no link exists, authorized project admins may add one. A 10-entry share reminder may open the existing review flow for an actual authored note only with the corresponding capability and no existing visible commentary share. Never auto-send, publish, charge, or infer a book is complete. The same export action reads Preview & export once commentary exists, without new restrictions.

Use existing progress counts and capability checks. No new analytics, visitor identifiers, or event trail. Private per-account/project/milestone explicit preferences (migration `20261228181000_project_milestone_preferences.sql`) snooze for seven UTC calendar days or dismiss permanently, with a common cooldown across project reminders. Fail closed without successful preference and permission checks. Show only on Details, never on initial creation/status, in editing fields, during another dialog, or on hidden/pending routes. Shared ModalDialog, keyboard/close, 44px targets and actual responsive checks per #332. No public activation from this feature.
