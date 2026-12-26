import assert from "node:assert/strict";
import { analyticsAsksFirst, cookieValue, decodeChoice, encodeChoice, latestChoice } from "../lib/analytics-choice";
import { makeAnalyticsPreference } from "../lib/analytics-privacy";
import { analyticsPage, campaignQuery, consentFor, referringSite } from "../lib/analytics-tag";

// Where counting may start before an answer. Unknown places wait.
for (const [country, region] of [["US", "TX"], ["US", "NY"]] as const) assert.equal(analyticsAsksFirst(country, region), false);
for (const [country, region] of [["US", "CA"], ["US", null], ["US", ""], ["GB", "ENG"], ["FR", "IDF"], ["CA", "QC"], ["IL", "TA"], [null, null], ["", "TX"], [null, "TX"]] as const) assert.equal(analyticsAsksFirst(country, region), true, `${country} ${region}`);

// Only a kind of page is ever named: no book, project, person or search.
const secret = /genesis|quran|alma|my-secret|someone|needle/i;
for (const path of ["/read/genesis/1", "/browse/quran", "/people/someone", "/projects/my-secret", "/projects/my-secret/commentary/alma/3", "/projects/my-secret/export", "/projects/my-secret/tools/x", "/search/needle", "/published-projects/someone", "/quran-thing"]) {
  const page = analyticsPage(path); assert(page && !secret.test(JSON.stringify(page)), path);
}
for (const path of ["/join", "/invite/abc", "/auth/confirm", "/auth/recovery", "/shared-works/abc", "/projects/a/link-share/note/3", "/admin", "/messages/4"]) assert.equal(analyticsPage(path), null, path);

assert.equal(campaignQuery("?utm_source=Newsletter&utm_campaign=launch_2026&q=genesis&ref=x"), "?utm_source=newsletter&utm_campaign=launch_2026");
assert.equal(campaignQuery("?utm_source=a@b.com&utm_term=5551234567&utm_medium=x%20y"), "");
assert.equal(referringSite("https://www.example.org/private/page?q=1", "https://www.drashx.com"), "https://www.example.org/");
for (const own of ["https://www.drashx.com/read/genesis/1", "", "android-app://x", "nonsense"]) assert.equal(referringSite(own, "https://www.drashx.com"), "");

assert.deepEqual(consentFor("basic"), { analytics_storage: "granted", ad_storage: "denied", ad_user_data: "denied", ad_personalization: "denied" });
assert.deepEqual(consentFor("full"), { analytics_storage: "granted", ad_storage: "granted", ad_user_data: "granted", ad_personalization: "denied" });

const now = Date.now(), yes = makeAnalyticsPreference("allow", now - 5_000), no = makeAnalyticsPreference("decline", now - 1_000);
assert.deepEqual(decodeChoice(encodeChoice(yes)), yes);
for (const bad of ["", null, "2.allow", "2.maybe.5", "1.allow." + now, `2.allow.${now}; x`]) assert.equal(decodeChoice(bad), null, String(bad));
assert.equal(latestChoice(yes, no, null)?.choice, "decline"); assert.equal(latestChoice(null, null), null);
assert.equal(cookieValue("a=1; dx_visitor=4.5; b=2", "dx_visitor"), "4.5"); assert.equal(cookieValue("xdx_visitor=4.5", "dx_visitor"), null);
console.log("Analytics tag: places that ask first, page kinds only, clean campaign tags, no ad personalization, and one remembered choice verified.");
