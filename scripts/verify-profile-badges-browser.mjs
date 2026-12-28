// Profile badges (#647) in the built app: Edit profile, the public page and the admin VIP list. Synthetic accounts and a stand-in database only.
// Run after `next build`: DRASHX_CHROMIUM_PATH=<chromium> npx tsx scripts/verify-profile-badges-browser.mjs   (DRASHX_BADGE_SHOTS=<dir> for screenshots)
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { setTimeout as sleep } from "node:timers/promises";
import { chromium } from "playwright-core";
import { documentBySlug, documentBody } from "../lib/legal.ts";
import { reviewedAnalyticsPublication as notice, reviewedAnalyticsDisclosure as disclosure } from "../lib/analytics-policy-manifest.mjs";

const legacy = documentBySlug("privacy"), shots = process.env.DRASHX_BADGE_SHOTS;
const policy = { ...legacy, version: notice.version, publishedAt: notice.publishedAt, title: notice.title, sections: legacy.sections.map(x => x.heading === "Cookies and analytics" ? { ...x, paragraphs: ["A Supabase cookie is necessary to keep you signed in.", disclosure] } : x) };
const documents = [{ slug: "privacy", version: notice.version, published_at: notice.publishedAt, title: notice.title, body: documentBody(policy), requires_acceptance: true }];
const admin = "10000000-0000-4000-8000-000000000001", member = "10000000-0000-4000-8000-000000000002";
const handles = { [admin]: "synthetic-admin", [member]: "synthetic-member" }, order = ["founder", "staff", "vip", "pro"];
let qualified, shown, vips, ready = true, refuse = false, saves;
const reset = () => { qualified = { [admin]: [...order], [member]: [] }; shown = []; vips = ["synthetic-member"]; saves = []; refuse = false; ready = true; };
reset();
let row = { public_name: "Synthetic Scholar with a Fairly Long Name", handle: handles[admin], bio: "Reads slowly.", status: "", religion: "", show_religion: false, denomination: "", show_denomination: false, interests: [], primary_language: "", published: true, search_discoverable: false, publication_consent_at: "2026-12-20T00:00:00Z", author_url: "", organization_name: "", organization_url: "", project_titles: [], show_projects: false, image_data: null, avatar_look: null, updated_at: "2026-12-21T00:00:00.000Z",
  show_photo_public: false, show_bio_public: true, show_status_public: true, show_author_website_public: false, show_organization_name_public: false, show_organization_website_public: false, show_interests_public: false, show_primary_language_public: false, show_followers_public: false, show_following_public: false, show_bookstore_public: false, bookstore_url: "" };
const makeUser = id => ({ id, email: "sample@example.test", aud: "authenticated", role: "authenticated", created_at: "2026-01-01", app_metadata: {}, user_metadata: {} });
const enc = value => Buffer.from(JSON.stringify(value)).toString("base64url");
const session = id => { const exp = Math.floor(Date.now() / 1000) + 3600; return "base64-" + enc({ access_token: [enc({ alg: "HS256" }), enc({ sub: id, exp }), "fixture"].join("."), refresh_token: "fixture", expires_at: exp, user: makeUser(id) }); };
const api = createServer(async (req, res) => {
  const url = new URL(req.url, "http://localhost"); let id, raw = "";
  try { id = JSON.parse(Buffer.from(req.headers.authorization.split(".")[1], "base64url")).sub; } catch {}
  for await (const part of req) raw += part;
  const input = raw ? JSON.parse(raw) : {}, name = url.pathname.split("/").at(-1);
  const send = (data, status = 200) => { if (req.headers.accept?.includes("object") && Array.isArray(data)) data = data[0] ?? null; res.writeHead(status, { "Content-Type": "application/json" }).end(JSON.stringify(data)); };
  const refused = () => send({ code: "42501", message: "Not available" }, 403), missing = () => send({ code: "PGRST202", message: "Not found" }, 404);
  if (!ready && /badges|vip/.test(name)) return missing();
  switch (name) {
    case "user": return handles[id] ? send(makeUser(id)) : send({ message: "Not signed in" }, 401);
    case "profiles": return send(handles[id] ? [{ id, full_name: "Synthetic", collaboration_name: row.public_name, collaboration_revision: 1, details_prompted_at: "2026-01-01" }] : []);
    case "legal_documents": return send(documents);
    case "legal_acceptances": return send(["terms", "privacy", "acceptable-use"].map(slug => ({ slug, version: slug === "privacy" ? notice.version : "2026-12-14.2" })));
    case "public_profile_drafts":
      if (id !== admin) return send([]);
      if (req.method === "PATCH") { row = { ...row, ...input, updated_at: new Date().toISOString() }; return send([{ user_id: id, updated_at: row.updated_at }]); }
      return send([row]);
    case "my_username_status": return send(handles[id] ? { handle: handles[id], has_claimed: false, pro: false, can_change: true, next_change_at: null } : null);
    case "read_public_profile": return send(input.p_handle === handles[admin] ? { ...row, avatar_style: null, followers_count: null, following_count: null } : null);
    case "public_profile_joined": return send("2026-12-01");
    case "read_profile_badges": return send(input.p_handle === handles[admin] ? order.filter(badge => shown.includes(badge) && qualified[admin].includes(badge)) : []);
    case "my_profile_badges": return id ? send(qualified[id].map(badge => ({ badge, shown: shown.includes(badge) }))) : refused();
    case "save_my_profile_badges": saves.push(input.p_shown); if (refuse || !input.p_shown.every(badge => qualified[id].includes(badge))) return refused(); shown = input.p_shown; return send(true);
    case "my_admin_access": return send(id === admin ? { openReports: 2 } : null);
    case "admin_message_reports": return id === admin ? send([]) : refused();
    case "admin_vip_accounts": return id === admin ? send(vips.map(handle => ({ handle, name: "A synthetic reader", avatar: null }))) : refused();
    case "admin_set_vip": if (id !== admin) return refused(); if (!/^synthetic-/.test(input.p_handle)) return send(false); vips = vips.filter(handle => handle !== input.p_handle); if (input.p_vip) vips.unshift(input.p_handle); return send(true);
    case "projects": case "project_members": case "books": case "works": case "translations": return send([]);
    default: return missing();
  }
});
const apiPort = Number(process.env.DRASHX_FIXTURE_API_PORT ?? 54321), port = 3197, base = `http://127.0.0.1:${port}`;
api.listen(apiPort, "127.0.0.1"); await once(api, "listening");
const app = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-p", String(port)], { env: { ...process.env, NEXT_PUBLIC_SUPABASE_URL: `http://127.0.0.1:${apiPort}` }, stdio: "pipe" });
let log = ""; app.stdout.on("data", x => { log += x; }); app.stderr.on("data", x => { log += x; });
const browser = await chromium.launch({ executablePath: process.env.DRASHX_CHROMIUM_PATH, args: ["--no-sandbox"] });
const open = async (id, width, options = {}) => {
  const context = await browser.newContext({ viewport: { width, height: 900 }, colorScheme: options.dark ? "dark" : "light", deviceScaleFactor: shots ? 2 : 1 });
  if (id) await context.addCookies([{ name: "sb-127-auth-token", value: session(id), url: base }]);
  const page = await context.newPage(); page.setDefaultTimeout(8000); page.problems = [];
  page.on("pageerror", error => page.problems.push(error.message));
  return page;
};
const settled = async (page, at) => {
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), `${at}: sideways overflow`);
  assert.deepEqual(page.problems, [], at);
};
const badges = root => root.getByRole("list", { name: "Badges" }).getByRole("listitem").allTextContents();
const shoot = (page, name) => shots && page.screenshot({ path: `${shots}/${name}.png` });
try {
  for (let i = 0; ; i++) { try { if ((await fetch(base + "/login")).ok) break; } catch {} if (i > 80) throw new Error("The app did not start. " + log); await sleep(250); }
  for (const width of [320, 390, 768, 1280]) {
    reset();
    const page = await open(admin, width, { dark: width === 390 }), guest = await open(null, width, { dark: width === 390 }), at = `${width}`;
    // Nothing is public until it is chosen.
    await guest.goto(`${base}/people/${handles[admin]}`); await guest.getByRole("heading", { level: 1 }).waitFor();
    assert.equal(await guest.getByRole("list", { name: "Badges" }).count(), 0, at);
    await page.goto(base + "/profile"); await page.locator("summary", { hasText: "Badges" }).click();
    const group = page.getByRole("group", { name: "Badges on your public profile" });
    assert.deepEqual(await group.getByRole("switch").evaluateAll(all => all.map(item => [item.closest("label").textContent.trim(), item.checked])), [["Founder", false], ["Staff", false], ["VIP", false], ["Pro", false]], at);
    assert.ok((await group.locator("label").evaluateAll(all => all.map(item => item.getBoundingClientRect().height))).every(height => height >= 44), `${at}: small switch`);
    // The keyboard works, and the preview follows before anything is saved.
    await group.getByRole("switch", { name: "VIP" }).focus(); await page.keyboard.press("Space");
    await group.getByRole("switch", { name: "Founder" }).check();
    const preview = page.getByRole("article", { name: "Profile preview" }); await preview.locator('[data-badge="founder"]').waitFor({ state: "attached" });
    assert.deepEqual(await badges(preview), ["Founder", "VIP"], at); assert.deepEqual(saves, []);
    await settled(page, `${at} editor`); await group.scrollIntoViewIfNeeded(); await shoot(page, `profile-badges-edit-${width}`);
    await page.getByRole("button", { name: "Save changes" }).click(); await page.waitForURL(url => url.pathname === `/people/${handles[admin]}`);
    assert.deepEqual(saves, [["founder", "vip"]], at);
    await guest.reload(); await guest.getByRole("list", { name: "Badges" }).waitFor(); assert.deepEqual(await badges(guest), ["Founder", "VIP"], at);
    // All four fit, also right to left and with double-size text.
    shown = [...order]; await guest.reload(); await guest.getByRole("list", { name: "Badges" }).waitFor(); assert.deepEqual(await badges(guest), ["Founder", "Staff", "VIP", "Pro"], at);
    await settled(guest, `${at} public`); await shoot(guest, `profile-badges-public-${width}`);
    await guest.evaluate(() => { document.documentElement.dir = "rtl"; }); await settled(guest, `${at} right to left`);
    await guest.evaluate(() => { document.documentElement.dir = "ltr"; document.documentElement.style.fontSize = "200%"; }); await settled(guest, `${at} double text`);
    // One that lapses goes at once.
    qualified[admin] = ["founder", "staff"]; await guest.reload(); await guest.getByRole("list", { name: "Badges" }).waitFor(); assert.deepEqual(await badges(guest), ["Founder", "Staff"], at);
    // A refused badge write says so, and the profile itself is kept.
    refuse = true; await page.goto(base + "/profile"); await page.locator("summary", { hasText: "Badges" }).click(); assert.equal(await group.getByRole("switch").count(), 2, at);
    await group.getByRole("switch", { name: "Staff" }).uncheck(); await page.getByRole("button", { name: "Save changes" }).click();
    await page.getByText("Your profile was saved, but your badges were not changed.").waitFor(); assert.deepEqual(saves.at(-1), ["founder"], at); refuse = false;
    // Nothing about badges for someone who has none, or before the database has them.
    qualified[admin] = []; await page.goto(base + "/profile"); await page.getByRole("button", { name: "Live preview" }).or(page.getByRole("heading", { name: "Preview", exact: true })).first().waitFor(); assert.equal(await page.locator("summary", { hasText: "Badges" }).count(), 0, at);
    ready = false; await page.reload(); await page.locator("summary", { hasText: "Websites" }).waitFor(); assert.equal(await page.locator("summary", { hasText: "Badges" }).count(), 0, at);
    await guest.reload(); await guest.getByRole("heading", { level: 1 }).waitFor(); assert.equal(await guest.getByRole("list", { name: "Badges" }).count(), 0, at); ready = true;
    // Site administrators give and take VIP by username.
    await page.goto(base + "/admin"); await page.getByRole("link", { name: "VIP", exact: true }).click(); const field = page.getByRole("textbox", { name: "Username to give VIP" }); await field.waitFor();
    await field.fill("nobody-here"); await page.keyboard.press("Enter"); await page.getByText("Nobody has that username.").waitFor(); assert.deepEqual(vips, ["synthetic-member"], at);
    await field.fill("@Synthetic-Friend"); await page.getByRole("button", { name: "Give VIP" }).click(); await page.getByText("@synthetic-friend", { exact: true }).waitFor(); assert.equal(await field.inputValue(), "", at);
    assert.ok((await page.locator("main button, main nav a").evaluateAll(all => all.map(item => item.getBoundingClientRect()).every(box => box.height >= 44 && box.width >= 44))), `${at}: small target`);
    await settled(page, `${at} admin`); await shoot(page, `profile-badges-admin-${width}`);
    await page.getByRole("button", { name: "Remove VIP from @synthetic-friend" }).click(); await page.getByText("@synthetic-friend", { exact: true }).waitFor({ state: "detached" }); assert.deepEqual(vips, ["synthetic-member"], at);
    // Anyone else finds nothing there.
    const other = await open(member, width); await other.goto(base + "/admin?show=vip"); await other.getByText(/not found|could not be found|doesn.t exist/i).first().waitFor(); assert.equal(await other.getByRole("textbox", { name: "Username to give VIP" }).count(), 0, at);
    for (const each of [page, guest, other]) await each.context().close();
    console.log(`${width}: profile badges PASS`);
  }
} catch (error) { console.error(log.slice(-1500)); throw error; }
finally { await browser.close(); app.kill(); api.close(); }
