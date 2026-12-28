import assert from "node:assert/strict";
import { cookieValue, decodeChoice, encodeChoice, latestChoice } from "../lib/analytics-choice";
import { makeAnalyticsPreference } from "../lib/analytics-privacy";
import { analyticsPage, campaignQuery, consentFor, referringSite } from "../lib/analytics-tag";

// Only a kind of page is ever named: no book, project, person or search.
const secret = /genesis|quran|alma|my-secret|someone|needle/i;
for (const path of ["/read/genesis/1", "/browse/quran", "/people/someone", "/projects/my-secret", "/projects/my-secret/commentary/alma/3", "/projects/my-secret/export", "/projects/my-secret/tools/x", "/search/needle", "/published-projects/someone"]) {
  const page = analyticsPage(path); assert(page && !secret.test(JSON.stringify(page)), path);
}
// Closed unless listed: links that grant access, recovery, settings and anything new.
for (const path of ["/join", "/invite/abc", "/auth/confirm", "/auth/recovery", "/auth/recovery/reset", "/register/check-email", "/account", "/account/details", "/settings", "/profile", "/shared-works/abc", "/published-research/abc", "/projects/a/link-share/note/3", "/projects/a/publication/note/3", "/projects/import", "/legal/accept", "/admin", "/messages/4", "/community-intent", "/some-new-page", "/projects/a/some-new-page"]) assert.equal(analyticsPage(path), null, path);

assert.equal(campaignQuery("?utm_source=Newsletter&utm_campaign=launch&utm_medium=email&q=genesis&ref=x"), "?utm_source=newsletter&utm_medium=email&utm_campaign=launch");
assert.equal(campaignQuery("?utm_source=first-baptist&utm_campaign=islam&utm_medium=x%20y&utm_term=launch&utm_content=share"), "", "a name we do not use was sent");
assert.equal(referringSite("https://www.google.com/search?q=quran"), "https://google.com/"); assert.equal(referringSite("https://t.co/abc"), "https://t.co/");
for (const other of ["https://my-synagogue.example.org/", "https://notgoogle.com/", "https://google.com.example.org/", "https://www.drashx.com/read/genesis/1", "", "android-app://x", "nonsense"]) assert.equal(referringSite(other), "", other);
assert.deepEqual(consentFor(true), { analytics_storage: "granted", ad_storage: "granted", ad_user_data: "denied", ad_personalization: "denied" });
assert.equal(consentFor(false).ad_storage, "denied");

const now = Date.now(), yes = makeAnalyticsPreference("allow", now - 5_000), no = makeAnalyticsPreference("decline", now - 1_000);
assert.deepEqual(decodeChoice(encodeChoice(yes)), yes);
for (const bad of ["", null, "2.allow", "2.maybe.5", "1.allow." + now, `2.allow.${now}; x`]) assert.equal(decodeChoice(bad), null, String(bad));
assert.equal(latestChoice(yes, no, null)?.choice, "decline"); assert.equal(latestChoice(null, null), null);
assert.equal(cookieValue("a=1; dx_visitor=4.5; b=2", "dx_visitor"), "4.5"); assert.equal(cookieValue("xdx_visitor=4.5", "dx_visitor"), null);
console.log("Analytics tag: page kinds only, known campaigns and sites, no ad personalization, and one remembered choice verified.");

// Split already-eligible broad page kinds into fixed tool names, never actual IDs.
for(const [path,title] of [["/research/maps","Maps"],["/research/timeline","Timelines"],["/research/topics","Topics"],["/research/words","Strong's concordance"],["/research/panels","Two passages"],["/research/passages","Related passages"],["/research/people-places","People and places"],["/projects/private-project-token/maps/hidden-map-token","Project maps"],["/projects/private-project-token/timelines/hidden-timeline-token","Project timelines"],["/projects/private-project-token/find-replace","Find and replace"]]){
 const page=analyticsPage(path);assert.equal(page?.title,title);assert(!JSON.stringify(page).includes("private-project-token")&&!JSON.stringify(page).includes("hidden-map-token")&&!JSON.stringify(page).includes("hidden-timeline-token"));
}
console.log("Feature categories are fixed, sanitized and remain consent-gated");
