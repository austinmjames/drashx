# Author bookstore link (#67)

An optional HTTP(S) bookselling destination in Profile → Websites, separate from author and organization websites. The public switch defaults off and is independent of other public profile fields. The live preview only displays safe links when selected; existing private profiles remain private and existing public profiles retain their current fields. A save uses the ordinary profile revision conflict check and requires the reviewed privacy choice before expanding visibility. The public projection strips the hidden URL before it reaches HTML. The link is never fetched or checked server-side.

Local isolated PostgreSQL: deployment migration preserves old public fields; rejects unsafe URL schemes, credentials, controls and backslashes; owner-only writes; withdrawal/unpublish removes public destination. Protected QA should verify private and public profiles, anonymous HTML/API, save/reopen, link safety, legacy schema, and phone/desktop layouts. No real author URLs are accessed.

Verified locally: optimized build, standalone regression suite, affected-file lint, disposable PGlite migration and actual optimized Chromium at 320/390/1280. Public page shows only the opted-in bookstore link; withdrawal removes it from public HTML and API; other profile visibility and counts remain independent.
