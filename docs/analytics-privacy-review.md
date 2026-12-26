# Google Analytics: how it works and how to turn it on

Issues #388, #142, #242. This replaces the earlier server-only page counter, which sent no country, device or returning-visitor details, so Google could show only page counts.

## What happens

- **Google's tag** (`G-95391PP058`) loads in the browser after someone chooses **Allow analytics**. Nothing is requested from Google before that, except below.
- **United States outside California:** basic counting starts on arrival, with a notice and **No thanks**. Google signals, advertising storage and the account code stay off until Allow. The place comes from Vercel's country and region headers. An unknown place waits for an answer.
- **California, the United Kingdom, the European Union and everywhere else:** asks first. The UK's 2026 exception for statistics does not cover a provider that may use or link the data for its own purposes, so Google Analytics still asks there.
- **Global Privacy Control** keeps analytics off everywhere.
- **Ad personalization is always off**, and no audiences may be built from this data. Most US state laws treat religious belief as sensitive, and Google restricts it for advertising.
- **Only the kind of page is sent** (`lib/analytics-tag.ts`), never a book, passage, search, project, person or address. Invitation, sign-in confirmation, private link, message and admin pages load nothing.
- **The answer is remembered** in a cookie set by the server (Safari clears what a page stores itself after seven days), and in `analytics_choices` for members. Allow lasts 12 months, No thanks 6. The visitor number lasts 13 months.
- **Events:** page_view, sign_up, login, project_created, export_started, share, search_used. No details are attached.

This is a product summary, not legal advice. A lawyer should review the policy before paid plans launch.

## Turning it on, in order

1. Apply `supabase/migrations/20261226040000_analytics_choices.sql`.
2. Release the app. Analytics stays off, because the live policy does not describe it yet.
3. Publish the policy: `supabase/publish/2026-12-26.1-privacy.sql`. Never before step 2. Everyone is asked to accept it once.
4. `DRASHX_PUBLIC_METRICS_ENABLED=1` stays. `DRASHX_GA4_MEASUREMENT_SECRET`, `DRASHX_METRICS_BUDGET_PASSWORD` and `DRASHX_METRICS_BUDGET_POOL_HOST` are no longer used and can be removed.

## Settings in Google Analytics (owner)

- **Data collection:** turn on Google signals. Age, gender and interests appear only from then on, only for people signed in to Google with ads personalization on, and only once there are enough visitors.
- **Data retention:** 14 months.
- **Enhanced measurement:** turn off "Page changes based on browser history events", site search, outbound clicks, form interactions and file downloads. The site counts pages itself, and those could send real addresses or searches.
- **Do not** link Google Ads or build audiences.

## Checks

`npm test` covers places, page names, campaign tags and stored answers. `scripts/verify-analytics-browser.mjs` runs the real app with Google's script replaced by a recorder. Real reports can only be confirmed in Google Analytics Realtime after release.
