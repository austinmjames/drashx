import assert from "node:assert/strict";
import { publicAnalyticsLabels, publicPageViewPayload, readPublicPageView } from "../lib/analytics-delivery";
import { analyticsNoticeVersion } from "../lib/analytics-privacy";

// Offline rehearsal of Google Measurement Protocol strict validation.
// No secrets, provider requests, or property/delivery claims.
for (const category of Object.keys(publicAnalyticsLabels)) {
  const view = readPublicPageView({ version: analyticsNoticeVersion, page: category, visit: "6142.97152" });
  assert(view);
  const payload = publicPageViewPayload(view);
  const validationBody = JSON.parse(JSON.stringify({ ...payload, validation_behavior: "ENFORCE_RECOMMENDATIONS" }));
  const { validation_behavior, ...wireBody } = validationBody;
  assert.equal(validation_behavior, "ENFORCE_RECOMMENDATIONS");
  assert.deepEqual(wireBody, payload);
  assert.deepEqual(Object.keys(wireBody).sort(), ["client_id", "consent", "events"]);
  assert.deepEqual(wireBody.consent, {ad_user_data: "DENIED", ad_personalization: "DENIED"});
  assert.equal(wireBody.events.length, 1);
  const [{name, params}] = wireBody.events;
  assert.equal(name, "page_view");
  assert.deepEqual(Object.keys(params).sort(), ["engagement_time_msec", "page_location", "page_referrer", "page_title", "session_id"]);
  // Without both, Google counts the page view and no visitor (#388). Neither may carry anything new or measured.
  assert.equal(params.session_id, view.visit.split(".")[0]);
  assert.equal(params.engagement_time_msec, 1);
  assert.equal(params.page_location, "https://www.drashx.com" + publicAnalyticsLabels[view.page][1]);
  assert.equal(params.page_title, publicAnalyticsLabels[view.page][0]);
  assert.equal(params.page_referrer, "");
  const path = new URL(params.page_location);
  assert(!path.search && !path.hash);
}
console.log("All 5 static page categories match the strict GA4 fixture; no Google or property validation claimed.");
