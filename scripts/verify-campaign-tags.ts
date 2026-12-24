// Claude (#242): synthetic checks for the pure campaign tag parser. Fictional registry only.
import { MAX_PARAMS, MAX_QUERY_LENGTH, approvedCampaigns, buildCampaignQuery, parseCampaignTags, type CampaignEntry, type CampaignTags } from "../lib/campaign-tags";

function assert(condition: boolean, message: string): asserts condition {
  if (!condition) throw new Error(message);
}
const NOW = 1_800_000_000_000;
const entry = (patch: Partial<CampaignEntry> = {}): CampaignEntry => ({
  campaign: "spring-study", sources: ["newsletter", "partner-blog"], mediums: ["email", "referral"], contents: ["header-link"], terms: ["hebrew"], refs: ["partner-a"],
  paths: ["/", "/read/genesis/1", "/pricing"], startsAtMs: NOW - 1000, endsAtMs: NOW + 1000, status: "active", ...patch,
});
const registry = { campaigns: [entry()] };
const run = (search: string, extra: Record<string, unknown> = {}) => parseCampaignTags({ registry, path: "/read/genesis/1", search, consent: true, nowMs: NOW, ...extra });
const why = (r: ReturnType<typeof run>) => (r.ok ? "ok" : r.reason);
const good = "utm_source=newsletter&utm_medium=email&utm_campaign=spring-study";

// Happy path returns only canonical registry values.
const ok = run(`?${good}&utm_content=header-link&utm_term=hebrew&ref=partner-a`);
assert(ok.ok && JSON.stringify(ok.tags) === '{"campaign":"spring-study","source":"newsletter","medium":"email","content":"header-link","term":"hebrew","ref":"partner-a"}' && ok.omitted.length === 0, "all fields accepted");
assert(run(good).ok && !(run(good) as { tags: { ref?: string } }).tags.ref, "optional fields are optional");
assert(run(good.replace("newsletter", "NEWSLETTER ")).ok, "values are matched after trim and lowercase");
assert(buildCampaignQuery((ok as unknown as { tags: CampaignTags }).tags) === `${good}&utm_content=header-link&utm_term=hebrew&ref=partner-a`, "canonical link query round-trips");
assert(run(buildCampaignQuery((ok as unknown as { tags: CampaignTags }).tags)).ok, "a built query parses back");
assert(buildCampaignQuery({ campaign: "c", source: "s", medium: "m" }) === "utm_source=s&utm_medium=m&utm_campaign=c", "optional tags are left out of the query");

// Consent is explicit; without it nothing is read and navigation is untouched.
for (const consent of [false, undefined, null, "true", 1, "yes", {}]) assert(why(run(good, { consent })) === "no-consent", `consent ${String(consent)}`);
assert(why(run("not a query at all %%%", { consent: false })) === "no-consent", "no consent short-circuits before reading anything");
assert(why(parseCampaignTags(undefined as never)) === "no-consent", "missing input is not consent");

// Missing, duplicate, unknown, malformed.
assert(why(run("utm_source=newsletter&utm_medium=email")) === "missing-field", "a missing campaign is a missing field");
assert(why(run("utm_campaign=spring-study&utm_medium=email")) === "missing-field" && why(run("utm_campaign=spring-study&utm_source=newsletter")) === "missing-field", "missing required fields");
assert(why(run(good + "&utm_source=partner-blog")) === "duplicate-field" && why(run(good + "&utm_campaign=spring-study")) === "duplicate-field", "duplicate required fields are refused");
assert(why(run(good + "&utm_term=hebrew&utm_term=hebrew")) === "ok" && (run(good + "&utm_term=hebrew&utm_term=hebrew") as { omitted: string[] }).omitted.join() === "utm_term", "a duplicate optional field is omitted, not guessed");
assert(why(run(good.replace("spring-study", "autumn"))) === "unknown-campaign" && why(run(good.replace("newsletter", "other"))) === "unknown-source" && why(run(good.replace("email", "sms"))) === "unknown-medium", "unknown identifiers");
const optional = run(`${good}&utm_content=nope&utm_term=hebrew&ref=stranger`) as { ok: true; tags: Record<string, string>; omitted: string[] };
assert(optional.ok && optional.tags.term === "hebrew" && !optional.tags.content && !optional.tags.ref && optional.omitted.join() === "utm_content,ref", "unapproved optional values are omitted by key only");
for (const bad of ["utm_source=news%20letter", "utm_source=%E0%A4%A", "utm_source=news/letter", "utm_source=", "utm_source=%00", "utm_source=a".padEnd(60, "a")]) {
  const r = run(`${bad}&utm_medium=email&utm_campaign=spring-study`);
  assert(!r.ok, `malformed ${bad}`);
}
assert(why(run("UTM_SOURCE=newsletter&UTM_MEDIUM=email&UTM_CAMPAIGN=spring-study")) === "missing-field", "key names are exact and lowercase");
assert(why(run(`${good}&extra=1&fbclid=abc&email=a@b.co&q=text`)) === "ok", "unknown keys are ignored unread");
assert(JSON.stringify((run(`${good}&email=a@b.co&q=secret`) as { tags: unknown }).tags).includes("secret") === false, "other params never reach the result");

// Personal-data-like values.
for (const value of ["person@example.com", "ann%40example.com", "5551234567", "123e4567-e89b-12d3-a456-426614174000", "0123456789abcdef01234567", "example.org"])
  assert(why(run(`utm_source=${value}&utm_medium=email&utm_campaign=spring-study`)) === "pii-like", `pii-like source ${value}`);
assert(why(run(`utm_source=newsletter&utm_medium=email&utm_campaign=${"12345678"}`)) === "pii-like", "a digit-run campaign is refused");
assert(run(`${good}&ref=ann@example.com`).ok && (run(`${good}&ref=ann@example.com`) as { omitted: string[] }).omitted[0] === "ref", "pii-like optional values are omitted");

// Registry window and status: expired, not started, paused, withdrawn.
const win = (patch: Partial<CampaignEntry>) => why(parseCampaignTags({ registry: { campaigns: [entry(patch)] }, path: "/read/genesis/1", search: good, consent: true, nowMs: NOW }));
assert(win({ endsAtMs: NOW }) === "expired" && win({ endsAtMs: NOW + 1 }) === "ok", "the end is exclusive");
assert(win({ startsAtMs: NOW + 1, endsAtMs: NOW + 10 }) === "not-started" && win({ startsAtMs: NOW }) === "ok", "the start is inclusive");
assert(win({ status: "withdrawn" }) === "not-active" && win({ status: "paused" }) === "not-active", "withdrawn and paused campaigns are refused");
// Registry hygiene: bad entries are dropped, never repaired.
assert(approvedCampaigns({ campaigns: [entry({ campaign: "Bad Name!" })] }).length === 0, "a malformed campaign code is dropped");
assert(approvedCampaigns({ campaigns: [entry({ campaign: "99999999" })] }).length === 0 && approvedCampaigns({ campaigns: [entry({ refs: ["ann@x.co"] })] }).length === 0 && approvedCampaigns({ campaigns: [entry({ sources: [] })] }).length === 0 && approvedCampaigns({ campaigns: [entry({ mediums: [] })] }).length === 0, "personal-looking, empty or bad lists drop the entry");
assert(approvedCampaigns({ campaigns: [entry(), entry({ sources: ["other"] })] }).length === 0, "a repeated campaign code drops both copies");
assert(approvedCampaigns({ campaigns: [entry({ startsAtMs: NOW, endsAtMs: NOW })] }).length === 0 && approvedCampaigns({ campaigns: [entry({ status: "live" as never })] }).length === 0 && approvedCampaigns({ campaigns: [entry({ startsAtMs: 1.5 })] }).length === 0, "bad windows or status drop the entry");
for (const paths of [["/projects/x"], ["/api/metrics"], ["/auth/callback"], ["/login"], ["/admin"], ["/", "/messages"], ["/read?x=1"], ["/read#a"], ["read"], ["//evil.com"], ["/a/../b"], ["/a b"], [""], ["https://x.co/"]])
  assert(approvedCampaigns({ campaigns: [entry({ paths })] }).length === 0, `unsafe registry path ${JSON.stringify(paths)}`);
for (const bad of [undefined, null, {}, { campaigns: "x" }, { campaigns: [null] }, { campaigns: Array(201).fill(entry({ campaign: "x" })) }]) assert(approvedCampaigns(bad).length === 0, "bad registry");
assert(why(parseCampaignTags({ registry: undefined, path: "/", search: good, consent: true, nowMs: NOW })) === "unknown-campaign", "no registry means no campaign");

// Paths: only approved public pages; private pages are never attributed.
assert(why(run(good, { path: "/pricing" })) === "ok" && why(run(good, { path: "/pricing/" })) === "ok" && why(run(good, { path: "/" })) === "ok", "approved paths incl. trailing slash and home");
assert(why(run(good, { path: "/legal/terms" })) === "path-not-approved", "an unapproved public page");
for (const path of ["/projects/my-book", "/projects", "/api/x", "/auth/callback", "/login", "/admin/users", "/profile/me", "/messages/1"]) assert(why(run(good, { path })) === "private-path", `private ${path}`);
assert(why(run(good, { path: "/projectsfoo" })) === "path-not-approved", "a prefix lookalike is not private, just unapproved");
for (const path of ["read", "/a?b=1", "/a#b", "//x", "/a b", 5, undefined, "/%2e%2e/x"]) assert(why(run(good, { path })) === "invalid-input", `invalid path ${String(path)}`);

// Bounds and invalid input.
assert(why(run("x=" + "a".repeat(MAX_QUERY_LENGTH))) === "query-too-long" && why(run("a=".repeat(MAX_PARAMS + 1).replace(/a=a=/g, "a="))) !== "ok", "oversized queries");
assert(why(run(Array.from({ length: MAX_PARAMS + 1 }, (_, i) => `k${i}=v`).join("&"))) === "query-too-long", "too many parameters");
assert(why(run(Array.from({ length: MAX_PARAMS }, (_, i) => `k${i}=v`).join("&"))) !== "query-too-long", "exactly the parameter limit is fine");
for (const patch of [{ search: undefined }, { search: 5 }, { nowMs: -1 }, { nowMs: 1.5 }, { nowMs: "1" }, { nowMs: undefined }]) assert(why(run(good, patch)) === "invalid-input", `invalid ${JSON.stringify(patch)}`);

const exactly = "x=" + "a".repeat(MAX_QUERY_LENGTH - 2);
assert(exactly.length === MAX_QUERY_LENGTH && why(run(exactly)) === "missing-field", "a query of exactly the limit is read");
assert(approvedCampaigns({ campaigns: [entry({ refs: ["12345678"] })] }).length === 0 && approvedCampaigns({ campaigns: [entry({ terms: ["123e4567-e89b-12d3-a456-426614174000"] })] }).length === 0, "personal-looking approved values drop the entry");
const long = "/" + "a".repeat(200);
assert(approvedCampaigns({ campaigns: [entry({ paths: [long] })] }).length === 0 && why(run(good, { path: long })) === "invalid-input", "over-long paths are refused");
assert(approvedCampaigns({ campaigns: Array.from({ length: 201 }, (_, i) => entry({ campaign: `c${i}` })) }).length === 0 && approvedCampaigns({ campaigns: Array.from({ length: 200 }, (_, i) => entry({ campaign: `c${i}` })) }).length === 200, "registry size limit");
// Pure: inputs frozen, deterministic, nothing returned but approved canonical strings.
const frozen = Object.freeze({ campaigns: Object.freeze([Object.freeze(entry())]) });
const a = parseCampaignTags({ registry: frozen, path: "/pricing", search: ok.ok ? `?${buildCampaignQuery(ok.tags)}` : "", consent: true, nowMs: NOW });
assert(JSON.stringify(a) === JSON.stringify(parseCampaignTags({ registry: frozen, path: "/pricing", search: ok.ok ? `?${buildCampaignQuery(ok.tags)}` : "", consent: true, nowMs: NOW })), "deterministic on frozen input");
assert(!JSON.stringify(run(`${good.replace("newsletter", "NEWSLETTER")}&q=SECRET`)).includes("SECRET") && !JSON.stringify(run(`${good.replace("newsletter", "NEWSLETTER")}`)).includes("NEWSLETTER"), "raw input values are never echoed");
console.log("campaign tag checks passed");
