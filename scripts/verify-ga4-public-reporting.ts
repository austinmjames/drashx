import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { publicPageViewPayload, readPublicPageView } from "../lib/analytics-delivery";
import { analyticsNoticeVersion } from "../lib/analytics-privacy";

const view = readPublicPageView({ version: analyticsNoticeVersion, page: "home", visit: "102.103" });
assert(view);
const payload = publicPageViewPayload(view);
const encoded = JSON.stringify(payload);
assert.equal(payload.events[0]?.name, "page_view");
assert.equal(payload.events[0]?.params.page_location, "https://www.drashx.com/");
assert.equal(payload.events[0]?.params.page_referrer, "");
assert.doesNotMatch(encoded, /session_id|engagement_time_msec/);
assert.deepEqual(Object.keys(payload.events[0]?.params ?? {}).sort(), ["page_location", "page_referrer", "page_title"]);

const note = readFileSync("docs/qa/ga4-public-page-reporting.md", "utf8");
assert.match(note, /8 `page_view` events on December 20, 2026/);
assert.match(note, /does not send `session_id` or `engagement_time_msec`/);
console.log("Verified the public page-view payload stays within the approved fields.");
