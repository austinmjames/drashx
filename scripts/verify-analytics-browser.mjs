// Google Analytics in the real app, with Google's script replaced by a recorder: nothing reaches Google.
// The app only allows analytics on the live site, so build once with lib/analytics-production-environment.mjs returning
// true, run with `node --import tsx`, then put that file back.
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { setTimeout as sleep } from "node:timers/promises";
import bundled from "@sparticuz/chromium";
import { chromium } from "playwright-core";
import { documentBody, documentBySlug, requiredDocuments } from "../lib/legal.ts";
import { reviewedAnalyticsDisclosure, reviewedAnalyticsPublication } from "../lib/analytics-policy-manifest.mjs";
import { analyticsNotice, analyticsTagNotice, messagesNotice } from "../lib/privacy-notices.ts";

const messages = messagesNotice(analyticsNotice(documentBySlug("privacy"), reviewedAnalyticsPublication, reviewedAnalyticsDisclosure)), current = analyticsTagNotice(messages);
let published = current; const saved = new Map(), id = "00000000-0000-4000-8000-000000012340";
const user = { id, email: "private-user@example.test", aud: "authenticated", role: "authenticated", app_metadata: {}, user_metadata: {}, created_at: "2026-01-01" };
const api = createServer(async (req, res) => {
  const name = new URL(req.url, "http://localhost").pathname.split("/").at(-1), member = req.headers.authorization?.split(".").length === 3;
  const send = (value, status = 200) => { if (req.headers.accept?.includes("object") && Array.isArray(value)) value = value[0] ?? null; res.writeHead(status, { "Content-Type": "application/json" }).end(JSON.stringify(value)); };
  if (name === "user") return member ? send(user) : send({ message: "Sign in required" }, 401);
  if (name === "legal_documents") return send([{ slug: "privacy", version: published.version, published_at: published.publishedAt, title: published.title, body: documentBody(published), requires_acceptance: true }]);
  if (name === "legal_acceptances") return send([...requiredDocuments().filter(doc => doc.slug !== "privacy"), published].map(({ slug, version }) => ({ slug, version })));
  if (name === "profiles") return send([{ id, full_name: "Private Fixture Name", details_prompted_at: "2026-01-01" }]);
  if (name === "analytics_choices") {
    if (req.method === "GET") return send(saved.has(id) ? [saved.get(id)] : []);
    let text = ""; for await (const part of req) text += part; const row = [JSON.parse(text)].flat()[0]; saved.set(row.user_id, row); return send([], 201);
  }
  return send([]);
});
api.listen(Number(process.env.DRASHX_TEST_API_PORT) || 4567, "127.0.0.1"); await once(api, "listening");
const port = process.env.DRASHX_TEST_PORT || "4568", base = "http://127.0.0.1:" + port;
const app = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-H", "127.0.0.1", "-p", port], { env: { ...process.env, DRASHX_PUBLIC_METRICS_ENABLED: "1", NEXT_TELEMETRY_DISABLED: "1", NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:" + api.address().port, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "fixture" }, stdio: ["ignore", "inherit", "inherit"] });
let browser;
try {
  let ready = false; for (let i = 0; i < 100 && !ready; i++) { try { ready = (await fetch(base + "/login", { signal: AbortSignal.timeout(5000) })).ok; } catch { await sleep(200); } } assert(ready);
  browser = await chromium.launch({ executablePath: await bundled.executablePath(), args: bundled.args });
  async function visitor({ width = 390, place = ["GB", "ENG"], gpc = false, member = false, blocked = false } = {}) {
    const context = await browser.newContext({ viewport: { width, height: 860 }, isMobile: width < 768, hasTouch: width < 768, reducedMotion: "reduce", colorScheme: width < 768 ? "light" : "dark",
      extraHTTPHeaders: { "x-vercel-ip-country": place[0], "x-vercel-ip-country-region": place[1], ...(gpc ? { "sec-gpc": "1" } : {}) } });
    const google = [];
    await context.route("**/*", route => { const url = new URL(route.request().url()); if (url.origin === base) return route.continue(); google.push(url.href);
      return url.hostname === "www.googletagmanager.com" ? route.fulfill({ contentType: "text/javascript", body: `document.cookie="_ga=GA1.1.7.8; Path=/";document.cookie="_ga_95391PP058=x; Path=/";` }) : route.abort(); });
    if (gpc) await context.addInitScript(() => Object.defineProperty(navigator, "globalPrivacyControl", { value: true, configurable: true }));
    if (blocked) await context.addInitScript(() => { const write = Storage.prototype.setItem; Storage.prototype.setItem = function (key, value) { if (key === "drashx.analytics-choice") throw new DOMException("Storage blocked", "SecurityError"); return write.call(this, key, value); }; });
    if (member) { const enc = value => Buffer.from(JSON.stringify(value)).toString("base64url"), exp = Math.floor(Date.now() / 1000) + 3600;
      await context.addCookies([{ name: "sb-127-auth-token", value: "base64-" + enc({ user, expires_at: exp, refresh_token: "fixture", access_token: [enc({ alg: "HS256" }), enc({ sub: id, exp }), "fixture"].join(".") }), url: base }]); }
    const page = await context.newPage(); page.setDefaultTimeout(12000);
    const hits = async () => (await page.evaluate(() => (window.dataLayer ?? []).map(item => Array.from(item)))).filter(item => item[0] !== "js");
    const cookie = async name => (await context.cookies()).find(item => item.name === name);
    const question = page.getByRole("complementary", { name: "Optional analytics" });
    const until = async (what, check) => { for (let i = 0; i < 80; i++) { if (await check()) return; await sleep(50); } assert.fail(what); };
    return { context, page, google, hits, cookie, question, until };
  }
  const named = (hits, name) => hits.filter(item => item[0] === "event" && item[1] === name).length, find = (hits, kind) => hits.filter(item => item[0] === kind);

  for (const width of [390, 1280]) {
    // Britain: nothing at all until Allow.
    const v = await visitor({ width }); await v.page.goto(base + "/read/genesis/1?utm_source=launch&utm_term=secret@example.test&q=needle"); await v.question.waitFor(); await sleep(400);
    assert.deepEqual(v.google, []); assert.deepEqual(await v.hits(), []); assert.equal(await v.cookie("dx_visitor"), undefined);
    assert(await v.page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    for (const name of ["Allow analytics", "No thanks"]) { const box = await v.question.getByRole("button", { name, exact: true }).boundingBox(); assert(box.height >= 44); }
    if (process.env.DRASHX_METRICS_SHOTS) await v.page.screenshot({ path: `${process.env.DRASHX_METRICS_SHOTS}/analytics-${width}.png` });
    await v.question.getByRole("button", { name: "Allow analytics", exact: true }).click(); await v.question.waitFor({ state: "detached" });
    await v.until("no page view after Allow", async () => named(await v.hits(), "page_view") === 1);
    let hits = await v.hits(); const id1 = (await v.cookie("dx_visitor")).value, config = find(hits, "config")[0][2];
    assert.deepEqual(find(hits, "consent")[0], ["consent", "default", { analytics_storage: "granted", ad_storage: "granted", ad_user_data: "granted", ad_personalization: "denied" }]);
    assert.equal(hits[0][0], "consent", "consent must be set before anything else");
    assert.deepEqual([config.client_id, config.allow_google_signals, config.allow_ad_personalization_signals, config.send_page_view, config.user_id], [id1, true, false, false, undefined]);
    assert.deepEqual(find(hits, "set")[0][1], { page_location: "https://www.drashx.com/read?utm_source=launch", page_title: "Public Reader", page_referrer: "" });
    assert(!/genesis|needle|secret/i.test(JSON.stringify(hits)), "a book, search or address was named");
    const kept = await v.cookie("dx_analytics"); assert(kept.expires - Date.now() / 1000 > 360 * 86400 && (await v.cookie("dx_visitor")).expires - Date.now() / 1000 > 390 * 86400);
    // Moving inside the site: one count each, and the campaign is not repeated.
    await v.page.evaluate(() => window.next.router.push("/changelog")); await v.until("no count after moving", async () => named(await v.hits(), "page_view") === 2);
    hits = await v.hits(); assert.equal(find(hits, "set").filter(item => typeof item[1] === "object").at(-1)[1].page_location, "https://www.drashx.com/changelog"); assert.equal(v.google.length, 1, "Google's script loaded twice");
    // Back another day, after the browser cleared what the page itself had stored.
    await v.page.evaluate(() => { localStorage.clear(); sessionStorage.clear(); }); await v.page.goto(base + "/browse"); await v.until("the choice was forgotten", async () => named(await v.hits(), "page_view") === 1);
    assert.equal(await v.question.count(), 0); assert.equal(find(await v.hits(), "config")[0][2].client_id, id1, "a returning visitor became a new one");
    // Turning it off ends it, here and after a reload, and takes the cookies away.
    await v.page.getByRole("button", { name: "Analytics preferences", exact: true }).click(); await v.page.getByRole("dialog", { name: "Analytics preferences" }).getByRole("button", { name: "No thanks", exact: true }).click();
    await v.until("cookies stayed", async () => !(await v.context.cookies()).some(item => /^_ga|^dx_visitor$/.test(item.name)));
    assert.equal(await v.page.evaluate(() => window["ga-disable-G-95391PP058"]), true);
    const loaded = v.google.length; await v.page.evaluate(() => localStorage.clear()); await v.page.goto(base + "/"); await sleep(500); assert.equal(await v.question.count(), 0); assert.equal(v.google.length, loaded); assert.deepEqual(await v.hits(), []);
    await v.context.close(); console.log(width + ": asks first abroad, sends only page kinds, recognizes a returning visitor, and stops for good PASS");
  }
  {
    // Texas: basic counting at once, without Google signals. Allow adds them. California and unknown places wait.
    const v = await visitor({ place: ["US", "TX"] }); await v.page.goto(base + "/browse"); await v.question.waitFor(); await v.until("basic counting did not start", async () => named(await v.hits(), "page_view") === 1);
    let hits = await v.hits(); assert.equal(find(hits, "consent")[0][2].ad_storage, "denied"); assert.equal(find(hits, "config")[0][2].allow_google_signals, false); const first = (await v.cookie("dx_visitor")).value;
    await v.question.getByRole("button", { name: "Allow analytics", exact: true }).click(); await v.until("Allow added nothing", async () => find(await v.hits(), "consent").length === 2); hits = await v.hits();
    assert.deepEqual([find(hits, "consent")[1][1], find(hits, "consent")[1][2].ad_user_data, find(hits, "config").at(-1)[2].allow_google_signals], ["update", "granted", true]); assert.equal(named(hits, "page_view"), 1, "the page was counted twice"); assert.equal((await v.cookie("dx_visitor")).value, first);
    await v.context.close();
    const no = await visitor({ place: ["US", "TX"] }); await no.page.goto(base + "/browse"); await no.question.waitFor(); await no.until("no count", async () => named(await no.hits(), "page_view") === 1); await no.question.getByRole("button", { name: "No thanks", exact: true }).click(); await no.until("cookies stayed", async () => !(await no.context.cookies()).some(item => /^_ga|^dx_visitor$/.test(item.name))); await no.context.close();
    for (const place of [["US", "CA"], ["US", ""], ["", ""], ["FR", "IDF"]]) { const w = await visitor({ place }); await w.page.goto(base + "/browse"); await w.question.waitFor(); await sleep(300); assert.deepEqual(w.google, [], place.join()); await w.context.close(); }
    for (const place of [["US", "TX"], ["GB", "ENG"]]) { const w = await visitor({ place, gpc: true }); await w.page.goto(base + "/browse"); await w.page.getByRole("button", { name: "Analytics preferences", exact: true }).waitFor(); await sleep(400); assert.deepEqual(w.google, []); assert.equal(await w.question.count(), 0); await w.context.close(); }
    console.log("United States outside California counts at once; California, unknown places and privacy signals wait or stay off PASS");
  }
  {
    // A member's answer follows the account to a second device, and a private address is never named.
    const one = await visitor({ member: true }); await one.page.goto(base + "/help/user-guide"); await one.question.waitFor(); await one.question.getByRole("button", { name: "Allow analytics", exact: true }).click(); await one.until("not saved with the account", async () => saved.get(id)?.choice === "allow");
    await one.until("no count", async () => named(await one.hits(), "page_view") === 1); const code = find(await one.hits(), "config")[0][2].user_id; assert.match(code, /^[0-9a-f]{32}$/); assert(!JSON.stringify(await one.hits()).includes(id) && !JSON.stringify(await one.hits()).includes("private-user"));
    const two = await visitor({ member: true, width: 1280 }); await two.page.goto(base + "/projects"); await two.until("asked again on a second device", async () => named(await two.hits(), "page_view") === 1); assert.equal(await two.question.count(), 0); assert.equal(find(await two.hits(), "config")[0][2].user_id, code);
    await two.page.evaluate(() => history.pushState(null, "", "/projects/synthetic-private/commentary/alma/1?secret=hidden")); await two.until("the editor was not counted", async () => named(await two.hits(), "page_view") === 2); assert(!/synthetic|alma|hidden/.test(JSON.stringify(await two.hits())));
    await one.context.close(); await two.context.close();
    const shut = await visitor({ blocked: true }); await shut.page.goto(base + "/browse"); await shut.question.waitFor(); await shut.question.getByRole("button", { name: "Allow analytics", exact: true }).click(); await shut.question.getByText("Your choice couldn’t be saved. Analytics is off.").waitFor(); assert.deepEqual(shut.google, []); await shut.context.close();
    const link = await visitor({ place: ["US", "TX"] }); await link.page.goto(base + "/join#token=abc"); await sleep(800); assert.deepEqual(link.google, [], "an invitation page loaded Google"); await link.context.close();
    published = messages; const old = await visitor({ place: ["US", "TX"] }); await old.page.goto(base + "/legal/privacy"); await sleep(600); assert.equal((await old.page.request.post(base + "/api/analytics/choice", { headers: { origin: base }, data: { version: 2, choice: "allow", chosenAt: Date.now() } })).status() < 500, true);
    await old.context.close();
    console.log("Member choice on two devices, account code only, private addresses, blocked storage and invitation pages PASS");
  }
} finally { await browser?.close(); app.kill(); api.closeAllConnections(); api.close(); }
