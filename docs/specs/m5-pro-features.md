# Milestone 5 — pro features

Paid tier: 2nd Opinion feed, voting and rankings, and Amazon author integrations. Billing and the Free/Pro boundary from the previous roadmap are included here.

Phone layout (#001) and skeleton loaders (#002) still apply. Their acceptance is an invariant in AGENTS.md.

## #028 — Free and Pro tiers and pricing page

`[5][p2] [Planned] #028 (x1): Free and Pro tiers and pricing page`

**Acceptance.**

**Scope.** Rebuild the welcome page as a marketing page: real screenshots and short GIFs or looping videos of the reader, word study, commentary, collaboration and the KDP export, plus clear calls to sign up. Add a pricing page once the tiers below are decided. This feeds L3 (billing).

**Paid tiers.** Decided Dec 12, 2026 (Austin): Free includes only 1 collaborator, to push people toward subscribing. Exact prices are not set yet.

- Free: reading every loaded text, word study and search, 1 project with 1 collaborator, commentary, comments, and PDF export with a watermark or limited pages.
- Pro (per project, monthly or yearly): unlimited collaborators, full KDP hardcover export (print-ready interior and cover template), clean PDF export, translation editing, intros, version history, and priority support.
- Possible add-ons: a one-time "print this book" export purchase instead of a subscription; a team or congregation plan covering many projects.

## #032 — Pro subscription billed per project

`[5][p2] [Planned] #032 (x1): Pro subscription billed per project`

From front and back matter (#021): - **Paid tiers.** When L3 starts enforcing plans, front and back matter pages follow the rule for intros (L0): authoring them is Pro. A Free project keeps the generated title and copyright pages in its export, and can read pages it already has, but cannot add or edit custom pages. A lapsed subscription never deletes pages. Until L3 ships, every project can author them, as with R1–R6 in general.

### L3 — Pro, priced per project

**Scope.** A paid Pro tier billed per project. Free projects keep R1–R6. Pro is a subscription on one project, not on the whole account.

**Acceptance.**

- An owner can subscribe one project and cancel it without changing their other projects.
- A lapsed subscription returns that project to the free tier and does not delete its text or notes.
- Viewers and editors of a Pro project are not billed on their own.

**Schema and architecture.** Needs a subscription row keyed by `project_id`, plus the billing provider. Nothing in the current migrations stores a plan or a price. Depends on `projects` and on an owner who can purchase. Build this only after the export in R6 is real enough to charge for.

### Complimentary owner entitlement

A trusted app-metadata grant can cover all projects the account owns, without charging or changing project membership. New owned projects inherit this grant. This is separate from global administrative permissions or paid per-project billing; a project the account merely edits or views does not become Pro. Until paid plans ship, collaborator invitations stay uncapped for everyone and all existing project permissions apply. The owner sees the grant in Project Details when configured; unbuilt features remain marked as planned. Future paid rules must combine the project subscription with any verified entitlement of that project's owner. Do not use user-editable metadata or an email allowlist for this decision.

## Added requests

These were not separate items in the previous roadmap. Each one is backlog.

## #071 — Public feed of 2nd Opinion posts

`[5][p3] [Backlog] #071 (x1): Public feed of 2nd Opinion posts`

**Scope.** Build the public "2nd Opinion" feed page where any user can browse and sort submitted commentary review posts.

## #072 — Request 2nd Opinion with a daily cap

`[5][p3] [Backlog] #072 (x1): Request 2nd Opinion with a daily cap`

**Scope.** Add a "Request 2nd Opinion" submission flow for Pro users enforcing a rate limit of 5 commentary posts per user per day and an audience visibility toggle (all users vs. same religion only).

## #073 — Lock consecutive 2nd Opinion replies

`[5][p3] [Backlog] #073 (x1): Lock consecutive 2nd Opinion replies`

**Scope.** Enforce turn-based reply locking on 2nd Opinion threads so Pro commenters cannot post a consecutive reply until the original post author responds.

## #074 — Delete your own 2nd Opinion posts

`[5][p3] [Backlog] #074 (x1): Delete your own 2nd Opinion posts`

**Scope.** Add delete controls allowing users to remove any of their own 2nd Opinion posts or replies.

## #075 — Pro upvotes and downvotes with daily cap

`[5][p3] [Backlog] #075 (x1): Pro upvotes and downvotes with daily cap`

**Scope.** Add upvote and downvote controls on 2nd Opinion comments for Pro users with backend enforcement of a 30-vote daily cap per user.

## #076 — Remove 2nd Opinion posts after 30 days

`[5][p3] [Backlog] #076 (x1): Remove 2nd Opinion posts after 30 days`

**Scope.** Create a scheduled background job to delete 2nd Opinion posts older than 30 days and trigger an in-app notification to the original author upon removal.

## #077 — Calculate user rank from community engagement

`[5][p4] [Backlog] #077 (x1): Calculate user rank from community engagement`

**Scope.** Implement backend scoring logic to calculate user rank from community engagement and quality metrics.

## #078 — Show earned rank on the public profile

`[5][p4] [Backlog] #078 (x1): Show earned rank on the public profile`

**Scope.** Display each user's earned rank badge/score on their public profile page.

## #079 — Link Amazon accounts for Pro users

`[5][p5] [Backlog] #079 (x1): Link Amazon accounts for Pro users`

**Scope.** Add Amazon account linking in Account/Profile settings for Pro users.

## #080 — Multiply rank using Amazon sales data

`[5][p5] [Backlog] #080 (x1): Multiply rank using Amazon sales data`

**Scope.** Integrate linked Amazon book sales and review ranking data into the user ranking service to apply a rank multiplier for verified Pro authors.

## #081 — Notify followers when an author publishes

`[5][p5] [Backlog] #081 (x1): Notify followers when an author publishes`

**Scope.** Trigger automated notifications to all followers via the Notification Center when an author publishes a new book on their linked Amazon account.
