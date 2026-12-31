// No privacy notice may appear, even for one frame, for someone who has already answered (#447).
// Build as scripts/verify-analytics-browser.mjs says: once with lib/analytics-production-environment.mjs returning true.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { createServer } from "node:http";
import { setTimeout as sleep } from "node:timers/promises";
import bundled from "@sparticuz/chromium";
import { chromium } from "playwright-core";
import { choiceCookie, encodeChoice } from "../lib/analytics-choice.ts";
import { reviewedAnalyticsDisclosure, reviewedAnalyticsPublication } from "../lib/analytics-policy-manifest.mjs";
import { analyticsPreferenceKey, makeAnalyticsPreference } from "../lib/analytics-privacy.ts";
import { documentBody, documentBySlug, requiredDocuments } from "../lib/legal.ts";
import { analyticsNotice, analyticsTagNotice, messagesNotice } from "../lib/privacy-notices.ts";

const older = messagesNotice(analyticsNotice(documentBySlug("privacy"), reviewedAnalyticsPublication, reviewedAnalyticsDisclosure)), current = analyticsTagNotice(older);
const id = "00000000-0000-4000-8000-000000012340", user = { id, email: "sample@example.test", aud: "authenticated", role: "authenticated", app_metadata: {}, user_metadata: {}, created_at: "2026-01-01" };
let accepted = current, account = null, failures = 0, unread = false;
const api = createServer(async (req, res) => {
  const name = new URL(req.url, "http://localhost").pathname.split("/").at(-1), member = req.headers.authorization?.split(".").length === 3;
  const send = (value, status = 200) => { if (req.headers.accept?.includes("object") && Array.isArray(value)) value = value[0] ?? null; res.writeHead(status, { "Content-Type": "application/json" }).end(JSON.stringify(value)); };
  for await (const part of req) void part;
  if (name === "user") return member ? send(user) : send({ message: "Sign in required" }, 401);
  if (name === "legal_documents") return send([{ slug: "privacy", version: current.version, published_at: current.publishedAt, title: current.title, body: documentBody(current), requires_acceptance: true }]);
  if (name === "legal_acceptances") { if (failures > 0) { failures--; return send({ message: "Fixture outage" }, 500); } return send([...requiredDocuments().filter(doc => doc.slug !== "privacy"), accepted].map(({ slug, version }) => ({ slug, version }))); }
  if (name === "profiles") return send([{ id, full_name: "Fixture Name", details_prompted_at: "2026-01-01" }]);
  if (name === "analytics_choices" && req.method === "GET") return unread ? send({ message: "Fixture outage" }, 500) : send(account ? [account] : []);
  return send([]);
});
api.listen(Number(process.env.DRASHX_TEST_API_PORT) || 4567, "127.0.0.1"); await once(api, "listening");
const port = "4592", base = "http://127.0.0.1:" + port, enc = value => Buffer.from(JSON.stringify(value)).toString("base64url"), exp = Math.floor(Date.now() / 1000) + 3600;
const session = "base64-" + enc({ user, expires_at: exp, refresh_token: "fixture", access_token: [enc({ alg: "HS256" }), enc({ sub: id, exp }), "fixture"].join(".") });
const app = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-H", "127.0.0.1", "-p", port], { env: { ...process.env, DRASHX_PUBLIC_METRICS_ENABLED: "1", NEXT_TELEMETRY_DISABLED: "1" }, stdio: ["ignore", "ignore", "inherit"] });
let browser;
try {
  for (let i = 0; i < 80; i++) { try { if ((await fetch(base + "/login")).ok) break; } catch { await sleep(150); } }
  browser = await chromium.launch({ executablePath: await bundled.executablePath(), args: bundled.args });
  const run = async ({ width = 390, member = false, kept = null, gpc = false, dir = "ltr" }) => {
    const context = await browser.newContext({ viewport: { width, height: 800 }, hasTouch: width < 768, colorScheme: width < 768 ? "light" : "dark", reducedMotion: "reduce", serviceWorkers: "block", extraHTTPHeaders: { "x-vercel-ip-country": "GB", ...(gpc ? { "sec-gpc": "1" } : {}) } });
    await context.route("**/*", route => new URL(route.request().url()).origin === base ? route.continue() : route.abort());
    if (member) await context.addCookies([{ name: "sb-127-auth-token", value: session, url: base }]);
    const answer = kept && makeAnalyticsPreference(kept.choice);
    if (kept?.cookie) await context.addCookies([{ name: choiceCookie, value: encodeChoice(answer), url: base }]);
    const page = await context.newPage(); page.setDefaultTimeout(12000);
    const cdp = await context.newCDPSession(page); await cdp.send("Network.enable"); await cdp.send("Network.setCacheDisabled", { cacheDisabled: true });
    await cdp.send("Network.emulateNetworkConditions", { offline: false, latency: 60, downloadThroughput: 450000, uploadThroughput: 150000 });
    // Every painted frame and every change to the page, from the first byte.
    await page.addInitScript(({ key, value, dir }) => {
      if (value) localStorage.setItem(key, value);
      const seen = window.__privacy = { frames: 0, notice: 0, gate: 0, mounts: 0 }; let up = false;
      const look = () => {
        const notice = [...document.querySelectorAll("aside[aria-labelledby]")].some(el => /Optional analytics/.test(el.textContent) && el.getClientRects().length);
        if (notice) { seen.notice++; if (!up) seen.mounts++; } up = notice;
        if ([...document.querySelectorAll("h1")].some(el => /Accept the terms|Privacy check unavailable/.test(el.textContent)) || location.pathname === "/legal/accept") seen.gate++;
      };
      new MutationObserver(look).observe(document, { childList: true, subtree: true, attributes: true });
      const frame = () => { if (document.documentElement && document.documentElement.dir !== dir) document.documentElement.dir = dir; seen.frames++; look(); requestAnimationFrame(frame); }; requestAnimationFrame(frame);
    }, { key: analyticsPreferenceKey, value: kept?.storage ? JSON.stringify(answer) : null, dir });
    const report = async () => { await sleep(500); return page.evaluate(() => window.__privacy); };
    const move = async to => { await page.evaluate(href => window.next.router.push(href), to); await page.waitForURL(url => url.pathname === to); };
    return { context, page, report, move };
  };
  const quiet = async (name, options) => {
    const v = await run(options), start = options.member ? "/projects" : "/changelog";
    await v.page.goto(base + start); let seen = await v.report(); assert(seen.frames > 10); assert.deepEqual([seen.notice, seen.gate], [0, 0], name + " cold");
    await v.move("/browse"); await v.move("/guides"); await v.page.goBack(); seen = await v.report(); assert.deepEqual([seen.notice, seen.gate], [0, 0], name + " moving");
    await v.page.reload(); seen = await v.report(); assert.deepEqual([seen.notice, seen.gate], [0, 0], name + " reload");
    assert.equal(new URL(v.page.url()).pathname, "/browse"); await v.context.close(); console.log(`${name} ${options.width ?? 390}: nothing in any frame PASS`);
  };
  const both = { storage: true, cookie: true };
  await Promise.all([quiet("guest, allowed", { width: 320, kept: { choice: "allow", ...both } }), quiet("guest, declined", { width: 1280, kept: { choice: "decline", ...both } }), quiet("guest, only the cookie left", { dir: "rtl", kept: { choice: "decline", cookie: true } })]);
  account = { user_id: id, choice: "decline", notice_version: 2, chosen_at: new Date().toISOString() };
  await Promise.all([quiet("member, answer kept with the account", { width: 768, member: true }), quiet("member, declined here", { width: 1280, member: true, kept: { choice: "decline", ...both } }), quiet("guest, privacy signal", { gpc: true })]);
  // One failed read is asked again, so an accepted agreement is never questioned.
  failures = 1; await quiet("member, one failed agreement read", { member: true });
  // The answer kept with the account cannot be read: it may be a no, so an older yes in this browser counts nothing.
  unread = true;
  {
    const v = await run({ member: true, kept: { choice: "allow", ...both } }); await v.page.goto(base + "/changelog"); const seen = await v.report();
    assert.deepEqual([seen.notice, seen.gate, await v.page.evaluate(() => window.dataLayer?.length ?? 0)], [0, 0, 0], "an unread answer"); await v.context.close();
    await quiet("member, answer unreadable", { width: 1280, member: true });
  }
  account = null; unread = false;
  {
    // Someone who has not answered is asked once, and the question stays put while they move about.
    const v = await run({ width: 390 }); await v.page.goto(base + "/changelog"); await v.page.getByRole("complementary", { name: "Optional analytics" }).waitFor();
    await v.move("/browse"); await v.move("/guides"); const seen = await v.report(); assert.equal(seen.mounts, 1, "the question came and went"); assert.equal(await v.page.evaluate(() => window.dataLayer?.length ?? 0), 0);
    await v.page.getByRole("button", { name: "No thanks", exact: true }).click(); await v.move("/changelog"); await v.page.reload(); const after = await v.report(); assert.equal(after.notice, 0); await v.context.close(); console.log("guest, not answered: asked once, then never again PASS");
  }
  {
    // A changed policy still stops at the agreement, with its own page and nothing of the page behind it.
    accepted = older; const v = await run({ width: 1280, member: true }); await v.page.goto(base + "/projects"); await v.page.getByRole("heading", { name: "Accept the terms", exact: true }).waitFor();
    const seen = await v.report(); assert.equal(seen.notice, 0, "a second question over the agreement"); assert.equal(await v.page.getByRole("heading", { name: "Projects", exact: true }).count(), 0); await v.context.close(); console.log("member, changed policy: one agreement page PASS");
  }
} finally { await browser?.close(); app.kill(); api.close(); }
