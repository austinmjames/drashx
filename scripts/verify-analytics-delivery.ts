import assert from "node:assert/strict";
import { analyticsNoticeVersion } from "../lib/analytics-privacy";
import { ga4MeasurementId, handlePublicPageView, readPublicPageView, publicPageViewPayload } from "../lib/analytics-delivery";

assert.equal(ga4MeasurementId, "G-95391PP058");
const origin = "https://www.drashx.com";
const body = { version: analyticsNoticeVersion, page: "public_reader", visit: "102.103" };
const make = (input: unknown = body, custom: Record<string, string> = {}) =>
  new Request(origin + "/api/metrics/public-page", { method: "POST",
    headers: { origin, "content-type": "application/json", "sec-fetch-site": "same-origin", ...custom }, body: JSON.stringify(input) });

async function main() {
  const values: unknown[] = [];
  let reservations = 0;
  const options = { enabled: true, origin, async authorize() { return true; }, async reserve() { reservations++; return true; }, async deliver(payload: unknown) { values.push(payload); return true; } };
  for (const [request, status] of [
    [make(body, { origin: "https://example.test" }), 403],
    [make(body, { "sec-fetch-site": "cross-site" }), 403],
    [make(body, { origin: "null", "sec-fetch-site": "same-site" }), 403],
    [make(body, { origin: "", "sec-fetch-site": "" }), 403],
    [make(body, { "sec-gpc": "1" }), 403],
    [make(body, { "content-type": "text/plain" }), 415],
    [make({ ...body, page: "/projects/private/book" }), 400],
    [make({ ...body, project: "private" }), 400],
    [make({ ...body, visit: "my@email.test" }), 400],
    [make({ ...body, version: 0 }), 400],
    [make("a".repeat(500)), 413],
  ] as const) assert.equal((await handlePublicPageView(request, options)).status, status);
  assert.equal((await handlePublicPageView(make(), { ...options, enabled: false })).status, 404);
  const beforePolicyCheck = reservations;
  const beforeProviderCheck = values.length;
  for (const authorize of [async () => false, async () => { throw new Error("Privacy version unavailable"); }]) {
    assert.equal((await handlePublicPageView(make(), { ...options, authorize })).status, 503);
  }
  assert.equal(reservations, beforePolicyCheck, "a failed policy check must not reserve budget");
  assert.equal(values.length, beforeProviderCheck, "a failed policy check must not contact the provider");

  assert.deepEqual(values, []);
  assert.equal(reservations,0);
  assert.equal((await handlePublicPageView(make(), {...options,reserve:undefined})).status,503);
  assert.equal((await handlePublicPageView(make(), {...options,async reserve() { reservations++; return false; }})).status,503);
  assert.equal((await handlePublicPageView(make(), {...options,async reserve() { reservations++; throw new Error("temporary unavailable"); }})).status,503);
  assert.equal(reservations,2);
  assert.deepEqual(values,[]);
  reservations = 0;
  const expected = { client_id: "102.103", consent: { ad_user_data: "DENIED", ad_personalization: "DENIED" },
    events: [{ name: "page_view", params: { session_id: "102", engagement_time_msec: 1, page_title: "Public Reader", page_location: origin + "/read", page_referrer: "" } }] };
  assert.deepEqual(publicPageViewPayload(readPublicPageView(body)!), expected);
  assert.equal((await handlePublicPageView(make(), options)).status, 204);
  assert.equal((await handlePublicPageView(make(body, { origin: "null" }), options)).status, 204);
  assert.deepEqual(values, [expected,expected]);
  assert.equal((await handlePublicPageView(make(), { ...options, async deliver() { throw new Error("unavailable"); } })).status, 503);
  assert.equal(reservations,3);
  assert.deepEqual(values, [expected,expected]);
  console.log("Disabled, opt-in inputs, origin, privacy signal, exact payload, and one required budget reservation per attempted send verified.");
}
void main().catch(error => { console.error(error); process.exitCode = 1; });
