# Google Analytics: how it works and how to turn it on

Issues #388, #142, #242. This replaces the earlier server-only page counter, which sent no country, device or returning-visitor details, so Google could show only page counts.

## What happens

- **Google's tag** (`G-95391PP058`) loads in the browser only after a yes, everywhere. Nothing is requested from Google before that. The UK's 2026 exception for statistics does not cover it, and most US state laws treat religious belief as sensitive, so there is no country where it starts by itself.
- **Three answers:** *Basic only* counts visits, location and device. *Allow all* adds Google signals and advertising cookies, for age, gender and interests (approved by the owner on 26 December 2026). *No thanks* sends nothing. Sending user data for ads (`ad_user_data`) and ad personalization are always off.
- **The consent date never renews by itself**, and an earlier answer cannot replace a later one, in the browser, the cookie or the account.
- **Google's script counts the page by itself as it loads**, with the real address and despite our settings. It is kept silent until it has read them.
- **The policy is confirmed for every page load.** If the published policy cannot be read, is unknown or is rolled back, nothing is asked, Google is not reached and the server refuses a yes. A no is always saved. A yes counts only after the server has kept it, so a refused one never comes back later. An earlier yes is paused and resumes. Only the preference button stays, for up to ten minutes, so it does not come and go.
- **Global Privacy Control** keeps analytics off everywhere, whether the browser sends it as a header or only shows it to the page. A yes under either is not saved.
- **Changing to No thanks** blocks Google's requests at once, because its script can hold a visit for up to five seconds. **Changing to Basic only** removes advertising cookies. After moving to a private page, the last public page may still be sent, as itself; nothing about the private page is.
- **Ad personalization is always off**, and no audiences may be built from this data. Google restricts religious belief for advertising.
- **Only the kind of page is sent** (`lib/analytics-tag.ts`), never a book, passage, search, project, person or address. A page that is not on the list loads nothing and silences a tag that is already loaded: invitations, sign-in links, password recovery, private links, messages, settings, admin, and any new page until it is added. Referring sites and campaign tags are sent only when they are on a short list. Signing out clears the account code.
- **The answer is remembered** in a cookie set by the server (Safari clears what a page stores itself after seven days), and in `analytics_choices` for members. A yes lasts 12 months, No thanks 6. The visitor number lasts 13 months.
- **Events:** page_view, sign_up, login, project_created, export_started, share, search_used. No details are attached.

This is a product summary, not legal advice. A lawyer should review the policy before paid plans launch.

## Turning it on, in order

1. Apply `supabase/migrations/20261226050000_analytics_choices.sql`.
2. Release the app. Analytics stays off, because the live policy does not describe it yet.
3. Publish the policy: `supabase/publish/2026-12-26.1-privacy.sql`. Never before step 2. Everyone is asked to accept it once. The owner approved the text on 26 December 2026 (recorded by Dot).
4. `DRASHX_PUBLIC_METRICS_ENABLED=1` stays. `DRASHX_GA4_MEASUREMENT_SECRET`, `DRASHX_METRICS_BUDGET_PASSWORD` and `DRASHX_METRICS_BUDGET_POOL_HOST` are no longer used and can be removed.

## Settings in Google Analytics (owner)

Confirmed by the owner on 26 December 2026.

- **Google signals** and **granular location and device data:** on. Country, city, device and demographic reports need them. Age, gender and interests appear only for people signed in to Google with ads personalization on, and only once there are enough visitors.
- **User-provided data collection:** off. The site also denies `ad_user_data`.
- **Enhanced measurement:** off. The site counts pages and actions itself.
- **Read from outside with care:** the script Google serves still contains `__ogt_1p_data_v2` and `__ogt_auto_events`. Those are tag settings (Data streams > Configure tag settings), not the two switches above. Enhanced measurement would appear as `__ccd_em_*`, and there is none. The browser test ran with Google's own script and nothing but the page kind was sent.
- **Admin > Data retention:** 14 months.
- **Do not** link Google Ads or build audiences.

## Known limits

- Safari may drop Google's session cookie after seven days. The visitor number survives, so people are not counted twice, but Google may mark a later visit as new.
- Real reports and Safari have not been tested. This includes age, gender and interests with `ad_user_data` denied: if they stay empty after a few weeks with enough visitors, that setting is the first thing to check.

## Checks

`npm test` covers page names, campaign tags and stored answers. `scripts/verify-analytics-browser.mjs` runs the real app with Google's script replaced by a recorder. With `DRASHX_GOOGLE_TAG_FILE` set to a saved copy of Google's script, it also runs the real one and captures everything it tries to send. Real reports can only be confirmed in Google Analytics Realtime after release.
