# GA4 public page reporting

Checked December 21, 2026. This is a read of the DrashX GA4 property. No production page view was sent for this check.

## What reporting shows

The DrashX property recorded 8 `page_view` events on December 20, 2026, in the property time zone America/Chicago.

| Page title | Path | Page views |
| --- | --- | --- |
| Browse | `/browse` | 3 |
| Home | `/` | 2 |
| User Guide | `/help/user-guide` | 2 |
| Public Reader | `/read` | 1 |

Those titles and paths match the approved public page categories. No account, project, search, or passage path appeared in the report.

The standard report for December 21 had no rows at check time. Realtime also had no events in the prior 30 minutes. An empty Realtime window means no eligible event arrived in that window. It does not undo the December 20 page views already in the standard report.

## What the sender includes

`lib/analytics-delivery.ts` sends a Measurement Protocol `page_view` with a temporary `client_id`, a coarse page title and path, an empty referrer, and denied ad consent. It does not send `session_id` or `engagement_time_msec`.

Google documents those fields as useful for Realtime and engagement reports. Their absence did not stop the December 20 `page_view` counts from appearing in the standard report. Adding session or engagement fields would change the approved privacy disclosure, which currently describes a public page category and a random identifier for the current browser tab. Those fields stay out until that disclosure is reviewed.

## What this check did not do

- No synthetic hit was sent to the live property.
- No Vercel Analytics or Google tag was added.
- Consent, Global Privacy Control, and the fail-closed metrics route were left unchanged.
