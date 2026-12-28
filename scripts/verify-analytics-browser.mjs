// Google Analytics in the real app, with Google's script replaced by a recorder: nothing reaches Google.
// The app only allows analytics on the live site, so build once with lib/analytics-production-environment.mjs returning
// true, run with `node --import tsx`, then put that file back.
import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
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
  if (name === "legal_documents" && !published) return send({ message: "Fixture outage" }, 500);
  if (name === "legal_documents") return send([{ slug: "privacy", version: published.version, published_at: published.publishedAt, title: published.title, body: documentBody(published), requires_acceptance: true }]);
  if (name === "legal_acceptances") return send([...requiredDocuments().filter(doc => doc.slug !== "privacy"), published ?? current].map(({ slug, version }) => ({ slug, version })));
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
      extraHTTPHeaders: { "x-vercel-ip-country": place[0], "x-vercel-ip-country-region": place[1], ...(gpc && gpc !== "page" ? { "sec-gpc": "1" } : {}) } });
    const google = [];
    await context.route("**/*", route => { const url = new URL(route.request().url()); if (url.origin === base) return route.continue(); google.push(url.href);
      return url.hostname === "www.googletagmanager.com" ? route.fulfill({ contentType: "text/javascript", body: `document.cookie="_ga=GA1.1.7.8; Path=/";document.cookie="_ga_95391PP058=x; Path=/";for(const item of [...dataLayer])if(item[1]==="ready")setTimeout(item[2].event_callback,50);` }) : route.abort(); });
    if (gpc && gpc !== "header") await context.addInitScript(() => Object.defineProperty(navigator, "globalPrivacyControl", { value: true, configurable: true }));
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
  const named = (hits, name) => hits.filter(item => item[0] === "event" && item[1] === name).length, find = (hits, kind) => hits.filter(item => item[0] === kind), who = hits => Object.assign({}, ...find(hits, "set").filter(item => typeof item[1] === "object").map(item => item[1]));

  for (const width of [390, 1280]) {
    // Nothing at all until Allow.
    const v = await visitor({ width }); await v.page.goto(base + "/read/genesis/1?utm_source=newsletter&utm_campaign=needle&utm_term=secret@example.test&q=needle"); await v.question.waitFor(); await sleep(400);
    assert.deepEqual(v.google, []); assert.deepEqual(await v.hits(), []); assert.equal(await v.cookie("dx_visitor"), undefined);
    assert(await v.page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    for (const name of ["Allow all", "Basic only", "No thanks"]) { const box = await v.question.getByRole("button", { name, exact: true }).boundingBox(); assert(box.height >= 44); }
    if (process.env.DRASHX_METRICS_SHOTS) await v.page.screenshot({ path: `${process.env.DRASHX_METRICS_SHOTS}/analytics-${width}.png` });
    await v.question.getByRole("button", { name: "Allow all", exact: true }).click(); await v.question.waitFor({ state: "detached" });
    await v.until("no page view after Allow", async () => named(await v.hits(), "page_view") === 1);
    let hits = await v.hits(); const id1 = (await v.cookie("dx_visitor")).value, config = find(hits, "config")[0][2], sent = who(hits);
    assert.deepEqual(find(hits, "consent")[0], ["consent", "default", { analytics_storage: "granted", ad_storage: "granted", ad_user_data: "denied", ad_personalization: "denied" }]);
    assert.equal(hits[0][0], "consent", "consent must be set before anything else");
    assert.deepEqual([sent.client_id, sent.allow_google_signals, sent.allow_ad_personalization_signals, config.send_page_view, sent.user_id], [id1, true, false, false, null]);
    assert.deepEqual({ page_location: sent.page_location, page_title: sent.page_title, page_referrer: sent.page_referrer }, { page_location: "https://www.drashx.com/read?utm_source=newsletter", page_title: "Public Reader", page_referrer: "" });
    assert(!/genesis|needle|secret/i.test(JSON.stringify(hits)), "a book, search or address was named");
    const kept = await v.cookie("dx_analytics"); assert(kept.expires - Date.now() / 1000 > 360 * 86400 && (await v.cookie("dx_visitor")).expires - Date.now() / 1000 > 390 * 86400);
    // Moving inside the site: one count each, and the campaign is not repeated.
    await v.page.evaluate(() => window.next.router.push("/changelog")); await v.until("no count after moving", async () => named(await v.hits(), "page_view") === 2);
    hits = await v.hits(); assert.equal(find(hits, "set").filter(item => typeof item[1] === "object").at(-1)[1].page_location, "https://www.drashx.com/changelog"); assert.equal(v.google.length, 1, "Google's script loaded twice");
    // Feature popularity uses an existing eligible category, not a place or query.
    await v.page.evaluate(() => window.next.router.push("/research/maps?find=private-location-needle"));
    await v.until("no map count after moving", async () => named(await v.hits(), "page_view") === 3);
    hits=await v.hits();const mapped=who(hits);
    assert.equal(mapped.page_location,"https://www.drashx.com/research/maps");assert.equal(mapped.page_title,"Maps");
    assert(!JSON.stringify(hits).includes("private-location-needle"));
    // Back another day, after the browser cleared what the page itself had stored.
    await v.page.evaluate(() => { localStorage.clear(); sessionStorage.clear(); }); await v.page.goto(base + "/browse"); await v.until("the choice was forgotten", async () => named(await v.hits(), "page_view") === 1);
    assert.equal(await v.question.count(), 0); assert.equal(who(await v.hits()).client_id, id1, "a returning visitor became a new one");
    // Turning it off ends it, here and after a reload, and takes the cookies away.
    await v.page.getByRole("button", { name: "Analytics preferences", exact: true }).click(); await v.page.getByRole("dialog", { name: "Analytics preferences" }).getByRole("button", { name: "No thanks", exact: true }).click();
    await v.until("cookies stayed", async () => !(await v.context.cookies()).some(item => /^_ga|^dx_visitor$/.test(item.name)));
    assert.equal(await v.page.evaluate(() => window["ga-disable-G-95391PP058"]), true);
    const loaded = v.google.length; await v.page.evaluate(() => localStorage.clear()); await v.page.goto(base + "/"); await sleep(500); assert.equal(await v.question.count(), 0); assert.equal(v.google.length, loaded); assert.deepEqual(await v.hits(), []);
    await v.context.close(); console.log(width + ": asks first, sends only page kinds, recognizes a returning visitor, and stops for good PASS");
  }
  {
    // Basic only: counted, without signals or advertising cookies. Allow all later adds them without counting the page again.
    const b = await visitor(); await b.page.goto(base + "/browse"); await b.question.getByRole("button", { name: "Basic only", exact: true }).click(); await b.until("Basic did not count", async () => named(await b.hits(), "page_view") === 1);
    let hits = await b.hits(); assert.equal(find(hits, "consent")[0][2].ad_storage, "denied"); assert.equal(who(hits).allow_google_signals, false); const first = (await b.cookie("dx_visitor")).value;
    // Losing the visitor number gives a new number, never a later consent date.
    const given = (await b.cookie("dx_analytics")).value; await b.context.clearCookies({ name: "dx_visitor" }); await sleep(20); await b.page.goto(base + "/browse"); await b.until("no new number", async () => Boolean(await b.cookie("dx_visitor"))); await b.until("no count", async () => named(await b.hits(), "page_view") === 1);
    assert.equal((await b.cookie("dx_analytics")).value, given, "the consent date was renewed without a new answer"); assert.notEqual((await b.cookie("dx_visitor")).value, first);
    const openChoices = async name => { await b.page.getByRole("button", { name: "Analytics preferences", exact: true }).click(); await b.page.getByRole("dialog", { name: "Analytics preferences" }).getByRole("button", { name, exact: true }).click(); };
    await openChoices("Allow all"); await b.until("Allow all added nothing", async () => find(await b.hits(), "consent").at(-1)[2].ad_storage === "granted"); hits = await b.hits(); assert.equal(who(hits).allow_google_signals, true); assert.equal(named(hits, "page_view"), 1);
    await openChoices("Basic only"); await b.until("Basic kept advertising storage", async () => find(await b.hits(), "consent").at(-1)[2].ad_storage === "denied"); assert.equal(who(await b.hits()).allow_google_signals, false);
    // An answer that arrives late is refused.
    const late = await b.page.evaluate(async () => (await fetch("/api/analytics/choice", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ version: 2, choice: "allow", chosenAt: Date.now() - 86400000 }) })).status); assert.equal(late, 409); assert.match((await b.cookie("dx_analytics")).value, /basic/);
    // Registering is counted on the next listed page, not on the confirmation page.
    await b.page.evaluate(() => history.pushState(null, "", "/register/check-email")); await b.until("still on", async () => await b.page.evaluate(() => window["ga-disable-G-95391PP058"]) === true); assert.equal(named(await b.hits(), "sign_up"), 0);
    await b.page.evaluate(() => history.pushState(null, "", "/browse")); await b.until("the sign-up was not counted", async () => named(await b.hits(), "sign_up") === 1);
    await b.context.close(); console.log("Basic only, moving between choices, consent date, late answers and sign-ups PASS");
  }
  {
    // Asked everywhere, and a privacy signal keeps it off.
    for (const place of [["US", "TX"], ["US", "CA"], ["", ""], ["FR", "IDF"]]) { const w = await visitor({ place }); await w.page.goto(base + "/browse"); await w.question.waitFor(); await sleep(300); assert.deepEqual(w.google, [], place.join()); assert.equal(await w.cookie("dx_visitor"), undefined); await w.context.close(); }
    // Either form of the signal is enough by itself.
    for (const gpc of [true, "header", "page"]) { const w = await visitor({ gpc }); await w.page.goto(base + "/browse"); await w.page.getByRole("button", { name: "Analytics preferences", exact: true }).waitFor(); await sleep(400); assert.deepEqual(w.google, []); assert.equal(await w.question.count(), 0); await w.context.close(); }
    const held = await visitor({ gpc: "header" }); await held.page.goto(base + "/browse"); await held.page.getByRole("button", { name: "Analytics preferences", exact: true }).waitFor();
    const yes = await held.page.evaluate(async () => (await fetch("/api/analytics/choice", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ version: 2, choice: "allow", chosenAt: Date.now() }) })).status); assert.equal(yes, 403); assert.equal(await held.cookie("dx_analytics"), undefined); await held.context.close();
    console.log("Every place asks first, and a privacy signal keeps it off PASS");
  }
  {
    // A member's answer follows the account to a second device, and a private address is never named.
    const one = await visitor({ member: true }); await one.page.goto(base + "/help/user-guide"); await one.question.waitFor(); await one.question.getByRole("button", { name: "Allow all", exact: true }).click(); await one.until("not saved with the account", async () => saved.get(id)?.choice === "allow");
    await one.until("no count", async () => named(await one.hits(), "page_view") === 1); const code = who(await one.hits()).user_id; assert.match(code, /^[0-9a-f]{32}$/); assert(!JSON.stringify(await one.hits()).includes(id) && !JSON.stringify(await one.hits()).includes("private-user"));
    const two = await visitor({ member: true, width: 1280 }); await two.page.goto(base + "/projects"); await two.until("asked again on a second device", async () => named(await two.hits(), "page_view") === 1); assert.equal(await two.question.count(), 0); assert.equal(who(await two.hits()).user_id, code);
    await two.page.evaluate(() => history.pushState(null, "", "/projects/synthetic-private/commentary/alma/1?secret=hidden")); await two.until("the editor was not counted", async () => named(await two.hits(), "page_view") === 2); assert(!/synthetic|alma|hidden/.test(JSON.stringify(await two.hits())));
    // A private page silences a tag that is already loaded, and leaving it counts again.
    const off = () => two.page.evaluate(() => window["ga-disable-G-95391PP058"]);
    for (const address of ["/invite/synthetic", "/messages/7", "/projects/synthetic/link-share/note/1", "/auth/recovery", "/settings", "/some-new-page"]) {
      const before = (await two.hits()).length; await two.page.evaluate(to => history.pushState(null, "", to), address); await two.until("still on at " + address, async () => await off() === true); await sleep(200);
      assert.equal((await two.hits()).length, before, address); assert.equal(two.google.length, 1);
      await two.page.evaluate(() => history.pushState(null, "", "/projects")); await two.until("did not resume", async () => await off() === false);
    }
    // Signing out without a reload clears the account code.
    await two.context.clearCookies({ name: "sb-127-auth-token" }); await two.page.evaluate(() => window.next.router.push("/browse")); await two.page.evaluate(() => window.next.router.refresh());
    await two.until("the account code stayed after signing out", async () => who(await two.hits()).user_id === null);
    await one.context.close(); await two.context.close();
    const shut = await visitor({ blocked: true }); await shut.page.goto(base + "/browse"); await shut.question.waitFor(); await shut.question.getByRole("button", { name: "Allow all", exact: true }).click(); await shut.question.getByText("Your choice couldn’t be saved. Analytics is off.").waitFor(); assert.deepEqual(shut.google, []); await shut.context.close();
    const link = await visitor({ place: ["US", "TX"] }); await link.page.goto(base + "/join#token=abc"); await sleep(800); assert.deepEqual(link.google, [], "an invitation page loaded Google"); await link.context.close();
    published = messages; const old = await visitor({ place: ["US", "TX"] }); await old.page.goto(base + "/legal/privacy"); await sleep(600); assert.equal((await old.page.request.post(base + "/api/analytics/choice", { headers: { origin: base }, data: { version: 2, choice: "allow", chosenAt: Date.now() } })).status(), 403);
    await old.context.close();
    console.log("Member choice on two devices, account code only, private addresses, blocked storage and invitation pages PASS");
  }
  {
    // The published policy cannot be confirmed: a kept yes must not reach Google, even just after it could.
    published = current; saved.clear();
    const v = await visitor(), preferences = page => page.getByRole("button", { name: "Analytics preferences", exact: true });
    const post = (page, choice) => page.evaluate(async choice => (await fetch("/api/analytics/choice", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ version: 2, choice, chosenAt: Date.now() }) })).status, choice);
    await v.page.goto(base + "/browse"); await v.question.getByRole("button", { name: "Allow all", exact: true }).click(); await v.until("no first count", async () => named(await v.hits(), "page_view") === 1);
    const unknown = { ...current, version: "2099-01-01.1", publishedAt: "2099-01-01T00:00:00.000Z" };
    for (const [what, state] of [["unavailable", null], ["unknown", unknown], ["rolled back", messages]]) {
      // A page that is already open goes silent when it learns of it.
      published = state; await v.page.evaluate(() => window.next.router.refresh()); await v.until(what + ": the open page kept counting", () => v.page.evaluate(() => window["ga-disable-G-95391PP058"] === true));
      v.google.length = 0;
      for (const path of ["/browse", "/read/genesis/1"]) { await v.page.goto(base + path); await preferences(v.page).waitFor(); await sleep(600); assert.deepEqual(v.google, [], what + " reached Google"); assert.deepEqual(await v.hits(), []); }
      assert.equal(await post(v.page, "allow"), 403); assert.equal(await post(v.page, "basic"), 403);
      const fresh = await visitor(); await fresh.page.goto(base + "/browse"); await preferences(fresh.page).waitFor(); await sleep(400); assert.equal(await fresh.question.count(), 0, what + ": asked without a confirmed policy"); assert.deepEqual(fresh.google, []);
      assert.equal(await post(fresh.page, "decline"), 204, "a no was refused"); await fresh.context.close();
      // Confirmed again: the kept answer counts without being asked again.
      published = current; await v.page.goto(base + "/browse"); await v.until(what + ": did not come back", async () => named(await v.hits(), "page_view") === 1); assert.equal(await v.question.count(), 0);
    }
    // The preferences window: paused, not on, with only a no to choose. That no lasts.
    const dialog = v.page.getByRole("dialog", { name: "Analytics preferences" }), kept = page => page.evaluate(() => JSON.parse(localStorage.getItem("drashx.analytics-choice") || "null")?.choice ?? null);
    published = null; await v.page.goto(base + "/browse"); await preferences(v.page).click(); await dialog.getByText("Analytics is paused right now. Your choice is kept.").waitFor();
    assert.equal(await dialog.getByRole("button", { name: /Allow all|Basic only/ }).count(), 0); await dialog.getByRole("button", { name: "No thanks", exact: true }).click(); await dialog.waitFor({ state: "detached" });
    published = current; v.google.length = 0; await v.page.goto(base + "/browse"); await preferences(v.page).waitFor(); await sleep(500); assert.equal(await kept(v.page), "decline"); assert.deepEqual(v.google, []);
    // Turning it back on in a page opened before the policy went away: refused, said so, and still off when the policy is back.
    const late = await visitor(); await late.page.goto(base + "/browse"); await late.question.waitFor(); published = null;
    await late.question.getByRole("button", { name: "Allow all", exact: true }).click(); await late.question.getByText("Your choice couldn’t be saved. Analytics is off.").waitFor(); assert.equal(await kept(late.page), null); assert.equal(await late.cookie("dx_analytics"), undefined);
    await late.question.getByRole("button", { name: "Allow all", exact: true }).waitFor({ state: "detached" }); await late.page.goto(base + "/browse"); const window2 = late.page.getByRole("dialog", { name: "Analytics preferences" });
    await preferences(late.page).click(); await window2.getByText("Analytics is off and can’t be turned on right now.").waitFor(); assert.equal(await window2.getByRole("button", { name: /Allow all|Basic only/ }).count(), 0);
    published = current; await late.page.goto(base + "/browse"); await late.question.waitFor(); await sleep(400); assert.deepEqual(late.google, [], "a refused yes came back");
    // In the window of an open page, an earlier Basic stays paused instead of becoming Allow all.
    await late.question.getByRole("button", { name: "Basic only", exact: true }).click(); await late.until("Basic did not count", async () => named(await late.hits(), "page_view") === 1); await preferences(late.page).click(); published = null; await window2.getByRole("button", { name: "Allow all", exact: true }).click();
    await window2.getByText("Your preference couldn’t be saved. Nothing was turned on.").waitFor(); await window2.getByText("Analytics is paused right now. Your choice is kept.").waitFor(); assert.equal(await kept(late.page), "basic"); assert.equal(await late.page.evaluate(() => window["ga-disable-G-95391PP058"]), true); await late.context.close();
    // A no given while a yes is still being saved wins, and a device clock that runs fast does not lose the answer.
    published = current; const slow = await visitor(); await slow.page.route("**/api/analytics/choice", async route => { if (route.request().postData().includes("allow")) await sleep(900); await route.continue(); });
    await slow.page.goto(base + "/browse"); await slow.question.getByRole("button", { name: "Allow all", exact: true }).click(); await slow.question.getByRole("button", { name: "No thanks", exact: true }).click(); await slow.question.waitFor({ state: "detached" }); await sleep(1500);
    assert.equal(await kept(slow.page), "decline"); assert.match((await slow.cookie("dx_analytics")).value, /decline/); assert.deepEqual(slow.google, []); await slow.context.close();
    const fast = await visitor(); await fast.page.goto(base + "/browse"); assert.equal(await fast.page.evaluate(async () => (await fetch("/api/analytics/choice", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ version: 2, choice: "basic", chosenAt: Date.now() + 90000 }) })).status), 204); await fast.context.close();
    await v.context.close(); console.log("Preferences window and open pages without a confirmed policy, a late yes, and a fast clock PASS"); console.log("Policy unavailable, unknown or rolled back: nothing reaches Google, no yes is saved, a no is, and it comes back PASS");
  }
  if (process.env.DRASHX_GOOGLE_TAG_FILE) {
    // Google's real script, saved to a file first. Everything it tries to send is captured here and never leaves.
    published = current; saved.clear();
    const script = readFileSync(process.env.DRASHX_GOOGLE_TAG_FILE, "utf8"), context = await browser.newContext({ viewport: { width: 1280, height: 860 }, reducedMotion: "reduce" }), sent = [];
    await context.route("**/*", route => { const request = route.request(), url = new URL(request.url()); if (url.origin === base) return route.continue();
      if (url.hostname === "www.googletagmanager.com" && url.pathname === "/gtag/js") return route.fulfill({ contentType: "text/javascript", body: script });
      sent.push(`${request.url()}\n${request.postData() ?? ""}`); return route.fulfill({ status: 204, body: "" }); });
    const page = await context.newPage(); page.setDefaultTimeout(12000); await page.goto(base + "/browse?q=needle&secret=hidden"); await page.getByRole("complementary", { name: "Optional analytics" }).getByRole("button", { name: "Allow all", exact: true }).click();
    const wait = async (what, check) => { for (let i = 0; i < 200; i++) { if (check()) return; await sleep(100); } assert.fail(what); };
    await wait("Google's tag sent nothing", () => sent.some(item => item.includes("en=page_view")));
    const visitorId = (await context.cookies()).find(item => item.name === "dx_visitor").value;
    const go = async to => { await page.evaluate(address => window.next.router.push(address), to); await sleep(1500); await page.evaluate(() => scrollTo(0, document.body.scrollHeight)); await sleep(1500); };
    await go("/read/genesis/1"); await page.evaluate(() => { const link = document.createElement("a"); link.href = "https://outside-link.example/private-target"; link.textContent = "x"; link.addEventListener("click", event => event.preventDefault()); document.body.append(link); link.click(); }); await go("/changelog");
    await sleep(6000); const before = sent.length;
    for (const address of ["/invite/synthetic-code", "/messages/77123", "/auth/recovery/reset", "/settings"]) { await page.evaluate(to => history.pushState(null, "", to), address); await sleep(1500); await page.evaluate(() => { scrollTo(0, 0); scrollTo(0, document.body.scrollHeight); }); await sleep(5500); }
    const quiet = sent.slice(before); if (process.env.DRASHX_GOOGLE_TAG_LOG) writeFileSync(process.env.DRASHX_GOOGLE_TAG_LOG, sent.join("\n---\n"));
    assert.equal(sent.join("\n").match(/en=page_view/g).length, 3, "a page was counted twice or missed");
    assert(sent.every(item => item.includes(`cid=${visitorId}&`)), "Google's tag used another visitor number"); assert(!sent.some(item => /[?&](em|ph|ad)=/.test(item)));
    assert.deepEqual(quiet, [], "Google's tag sent something from a private page");
    assert(!/genesis|needle|hidden|synthetic|77123|private-target|private-user/i.test(decodeURIComponent(sent.join("\n").replace(/%(?![0-9a-f]{2})/gi, ""))), "Google's tag sent a real address, search or link");
    await context.close(); console.log(`Google's real tag: ${sent.length} requests captured, none with a real address, and silent on private pages PASS`);
  }
  if (process.env.DRASHX_GOOGLE_TAG_FILE) {
    // The same real script arriving late, while the visitor changes their mind or moves on. Judged by packets and cookies alone.
    const script = readFileSync(process.env.DRASHX_GOOGLE_TAG_FILE, "utf8");
    async function slow(delay) {
      const context = await browser.newContext({ viewport: { width: 1280, height: 860 }, reducedMotion: "reduce" }), sent = []; let asked = false, arrived = false;
      await context.route("**/*", async route => { const request = route.request(), url = new URL(request.url()); if (url.origin === base) return route.continue();
        if (url.pathname === "/gtag/js") { asked = true; await sleep(delay); arrived = true; return route.fulfill({ contentType: "text/javascript", body: script }).catch(() => {}); }
        sent.push({ at: Date.now(), text: `${request.url()}\n${request.postData() ?? ""}` }); return route.fulfill({ status: 204, body: "" }).catch(() => {}); });
      // Google times its own script on a few random visits. Here every visit is picked, so a report would always show.
      await context.addInitScript(() => { Math.random = () => .99999; });
      const page = await context.newPage(); page.setDefaultTimeout(12000); await page.goto(base + "/browse");
      const wait = async (what, check) => { for (let i = 0; i < 200; i++) { if (await check()) return; await sleep(50); } assert.fail(what); };
      const pick = async name => { await page.getByRole("button", { name: "Analytics preferences", exact: true }).click(); await page.getByRole("dialog", { name: "Analytics preferences" }).getByRole("button", { name, exact: true }).click(); };
      const cookies = async match => (await context.cookies()).map(item => item.name).filter(name => match.test(name));
      await page.getByRole("complementary", { name: "Optional analytics" }).getByRole("button", { name: "Allow all", exact: true }).click(); await wait("the script was not asked for", () => asked);
      return { context, page, sent, wait, pick, cookies, arrived: () => arrived, move: to => page.evaluate(address => history.pushState(null, "", address), to) };
    }
    const google = /^(_ga|_gcl_|_gac_|_gid|_gat|FPGCL)/, adsOn = item => !/[?&]gcs=G1?01(&|$)/.test(item.text.split("\n")[0]);
    const outcomes = await Promise.allSettled([
      (async () => { const v = await slow(2500); await v.pick("Basic only"); assert(!v.arrived()); await v.wait("Basic sent nothing", () => v.sent.length > 0); await sleep(6000);
        assert.deepEqual(v.sent.filter(adsOn).map(item => item.text), [], "advertising storage was used after changing to Basic"); assert.deepEqual(await v.cookies(/^(_gcl_|_gac_|FPGCL)/), []); assert(v.sent.every(item => /[?&]npa=1/.test(item.text))); await v.context.close(); })(),
      (async () => { const v = await slow(2500); await v.pick("No thanks"); assert(!v.arrived()); await v.wait("the script never arrived", () => v.arrived()); await sleep(6500); assert.deepEqual(v.sent, [], "sent after No thanks"); assert.deepEqual(await v.cookies(google), []); await v.context.close(); })(),
      (async () => { const v = await slow(2500); await v.move("/invite/synthetic-code"); assert(!v.arrived()); await v.wait("the script never arrived", () => v.arrived()); await sleep(6500); assert.deepEqual(v.sent, [], "sent from a private page"); assert.deepEqual(await v.cookies(google), []);
        await v.move("/browse"); await v.wait("did not resume", () => v.sent.length > 0); await sleep(6000); assert(!/invite|synthetic/.test(JSON.stringify(v.sent))); await v.context.close(); })(),
      (async () => { const v = await slow(0); await v.wait("nothing sent", () => v.sent.length > 0); await v.move("/changelog"); await v.page.getByRole("button", { name: "Analytics preferences", exact: true }).waitFor(); await sleep(300); await v.pick("No thanks"); await sleep(200); const off = Date.now(); await sleep(7000);
        assert.deepEqual(v.sent.filter(item => item.at > off).map(item => item.text), [], "a held packet left after No thanks"); assert.deepEqual(await v.cookies(google), []); assert.equal(await v.page.evaluate(async () => (await fetch("/api/analytics/choice", { method: "POST" })).status), 403, "other requests must still work");
        const again = v.sent.length; await v.pick("Basic only"); await v.move("/browse"); await v.wait("did not start again", () => v.sent.length > again); await v.context.close(); })(),
      (async () => { const v = await slow(0); await v.wait("nothing sent", () => v.sent.length > 0); await v.move("/changelog"); await sleep(300); await v.move("/invite/synthetic-code"); await sleep(200); const off = Date.now(); await sleep(7000);
        
        // Google holds an event for up to five seconds. The last public page may still leave, as itself; nothing about the private one may.
        const late = v.sent.filter(item => item.at > off); assert(late.length <= 1 && late.every(item => /dl=https%3A%2F%2Fwww\.drashx\.com%2Fchangelog&/.test(item.text) && !/invite|synthetic/.test(item.text)), "a private page was counted"); await v.context.close(); })(),
      (async () => { const v = await slow(0); await v.wait("nothing sent", () => v.sent.length > 0); await v.context.addCookies([{ name: "_gcl_au", value: "1.1.5.6", url: base }]); await v.pick("Basic only"); await sleep(200); const from = Date.now(); assert.deepEqual(await v.cookies(/^(_gcl_|_gac_|FPGCL)/), []);
        await v.move("/changelog"); await v.wait("Basic sent nothing", () => v.sent.some(item => item.at > from)); await sleep(6000); assert.deepEqual(v.sent.filter(item => item.at > from && adsOn(item)).map(item => item.text), [], "advertising storage was used after changing to Basic"); await v.context.close(); })(),
    ]);
    assert.deepEqual(outcomes.filter(item => item.status === "rejected").map(item => String(item.reason?.message ?? item.reason).slice(0, 900)), []);
    console.log("Google's real tag, arriving late: changing to Basic or No thanks, and private pages, by packets and cookies PASS");
  }
} finally { await browser?.close(); app.kill(); api.closeAllConnections(); api.close(); }
